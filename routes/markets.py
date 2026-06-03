from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId
from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import get_jwt, jwt_required

from models.market import build_market_document, sanitize_market_document
from utils.pricing import build_priced_market_fields

markets_bp = Blueprint("markets", __name__)

ALLOWED_STATUSES = {"open", "closed", "resolved", "cancelled"}
ALLOWED_SORTS = {
    "newest": [("created_at", -1)],
    "oldest": [("created_at", 1)],
    "volume_desc": [("volume", -1), ("created_at", -1)],
    "volume_asc": [("volume", 1), ("created_at", -1)],
    "end_time_asc": [("end_time", 1), ("created_at", -1)],
    "end_time_desc": [("end_time", -1), ("created_at", -1)],
}
DEFAULT_SORT = "newest"


def success_response(message, data=None, status_code=200):
    payload = {"success": True, "message": message}
    if data is not None:
        payload["data"] = data
    return jsonify(payload), status_code


def error_response(message, status_code=400):
    return jsonify({"success": False, "message": message}), status_code


def get_markets_collection():
    return current_app.db["markets"]


def parse_object_id(raw_value):
    if not isinstance(raw_value, str) or not raw_value.strip():
        raise ValueError("market_id is required")

    raw_value = raw_value.strip()
    if not ObjectId.is_valid(raw_value):
        raise ValueError("Invalid market_id")

    try:
        object_id = ObjectId(raw_value)
    except (InvalidId, TypeError) as exc:
        raise ValueError("Invalid market_id") from exc

    if str(object_id) != raw_value.lower():
        raise ValueError("Invalid market_id")

    return object_id


def parse_status(value):
    if value is None or value == "":
        return None

    normalized = str(value).strip().lower()
    if normalized not in ALLOWED_STATUSES:
        raise ValueError("Invalid status")
    return normalized


def parse_sort(value):
    if value is None or str(value).strip() == "":
        return DEFAULT_SORT

    normalized = str(value).strip().lower()
    if normalized not in ALLOWED_SORTS:
        raise ValueError("Invalid sort")
    return normalized


def parse_text(value, field_name, min_length=1, max_length=255):
    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be a string")

    normalized = value.strip()
    if len(normalized) < min_length or len(normalized) > max_length:
        raise ValueError(f"{field_name} must be between {min_length} and {max_length} characters")

    return normalized


def parse_non_negative_float(value, field_name):
    try:
        number = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field_name} must be a valid number") from exc

    if number < 0:
        raise ValueError(f"{field_name} must be non-negative")

    return number


def parse_non_negative_int(value, field_name):
    try:
        number = int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field_name} must be an integer") from exc

    if number < 0:
        raise ValueError(f"{field_name} must be non-negative")

    return number


def parse_end_time(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("end_time is required")

    normalized = value.strip()
    if normalized.endswith("Z"):
        normalized = normalized.replace("Z", "+00:00")

    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError as exc:
        raise ValueError("end_time must be a valid ISO datetime") from exc

    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    else:
        parsed = parsed.astimezone(timezone.utc)

    parsed_utc = parsed.replace(tzinfo=None)

    if parsed_utc <= datetime.utcnow():
        raise ValueError("end_time must be in the future")

    return parsed_utc


def build_market_filters(args):
    filters = {}

    category = args.get("category")
    if category is not None and str(category).strip():
        filters["category"] = {"$regex": f"^{parse_text(category, 'category', 1, 100)}$", "$options": "i"}

    status = parse_status(args.get("status"))
    if status:
        filters["status"] = status

    search = args.get("search")
    if search is not None and str(search).strip():
        search_term = parse_text(search, "search", 1, 100)
        filters["$or"] = [
            {"question": {"$regex": search_term, "$options": "i"}},
            {"category": {"$regex": search_term, "$options": "i"}},
        ]

    return filters


def serialize_market(document):
    market = sanitize_market_document(document)
    priced_fields = build_priced_market_fields(
        document.get("yes_pool", 0),
        document.get("no_pool", 0),
    )
    market["yes_price"] = priced_fields["yes_price"]
    market["no_price"] = priced_fields["no_price"]
    market["yes_pool"] = priced_fields["yes_pool"]
    market["no_pool"] = priced_fields["no_pool"]
    return market


@markets_bp.get("/markets")
def list_markets():
    try:
        filters = build_market_filters(request.args)
        sort_key = parse_sort(request.args.get("sort"))
    except ValueError as exc:
        return error_response(str(exc), 400)

    documents = list(get_markets_collection().find(filters).sort(ALLOWED_SORTS[sort_key]))
    markets = [serialize_market(document) for document in documents]

    return success_response(
        "Markets fetched successfully",
        {
            "markets": markets,
            "count": len(markets),
            "filters": {
                "category": request.args.get("category"),
                "search": request.args.get("search"),
                "status": request.args.get("status"),
                "sort": sort_key,
            },
        },
    )


@markets_bp.get("/markets/<market_id>")
def get_market(market_id):
    try:
        object_id = parse_object_id(market_id)
    except ValueError as exc:
        return error_response(str(exc), 400)

    document = get_markets_collection().find_one({"_id": object_id})
    if not document:
        return error_response("Market not found", 404)

    return success_response(
        "Market fetched successfully",
        {"market": serialize_market(document)},
    )


@markets_bp.post("/admin/markets")
@jwt_required()
def create_market():
    claims = get_jwt()
    if not claims.get("is_admin", False):
        return error_response("Admin access required", 403)

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Request body must be valid JSON", 400)

    try:
        question = parse_text(payload.get("question"), "question", 10, 300)
        category = parse_text(payload.get("category"), "category", 2, 100)
        icon = parse_text(payload.get("icon"), "icon", 1, 100)
        status = parse_status(payload.get("status", "open")) or "open"
        end_time = parse_end_time(payload.get("end_time"))
        priced_fields = build_priced_market_fields(
            payload.get("yes_pool", 0),
            payload.get("no_pool", 0),
        )
        volume = parse_non_negative_float(payload.get("volume", 0), "volume")
        traders_count = parse_non_negative_int(payload.get("traders_count", 0), "traders_count")

        resolved_outcome = payload.get("resolved_outcome")
        if resolved_outcome is not None:
            resolved_outcome = str(resolved_outcome).strip().lower()
            if resolved_outcome not in {"yes", "no"}:
                raise ValueError("resolved_outcome must be yes, no, or null")
    except ValueError as exc:
        return error_response(str(exc), 400)

    market_document = build_market_document(
        question=question,
        category=category,
        icon=icon,
        yes_price=priced_fields["yes_price"],
        no_price=priced_fields["no_price"],
        yes_pool=priced_fields["yes_pool"],
        no_pool=priced_fields["no_pool"],
        volume=volume,
        traders_count=traders_count,
        status=status,
        end_time=end_time,
        resolved_outcome=resolved_outcome,
    )

    result = get_markets_collection().insert_one(market_document)
    created_document = get_markets_collection().find_one({"_id": result.inserted_id})

    return success_response(
        "Market created successfully",
        {"market": serialize_market(created_document)},
        201,
    )
