from datetime import datetime

from bson import ObjectId
from pymongo import ReturnDocument

from models.trade import build_trade_document, sanitize_trade_document
from models.market import sanitize_market_document
from utils.pricing import calculate_market_prices

ALLOWED_SIDES = {"yes", "no"}


def _parse_object_id(value, field_name):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field_name} is required")

    normalized = value.strip()
    if not ObjectId.is_valid(normalized):
        raise ValueError(f"Invalid {field_name}")

    object_id = ObjectId(normalized)
    if str(object_id) != normalized.lower():
        raise ValueError(f"Invalid {field_name}")

    return object_id


def _parse_positive_quantity(value):
    try:
        quantity = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError("quantity must be a valid number") from exc

    if quantity <= 0:
        raise ValueError("quantity must be greater than 0")

    if quantity > 100000:
        raise ValueError("quantity is too large")

    return round(quantity, 4)


def _parse_side(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("side is required")

    side = value.strip().lower()
    if side not in ALLOWED_SIDES:
        raise ValueError("side must be either yes or no")

    return side


def parse_trade_payload(payload):
    if not isinstance(payload, dict):
        raise ValueError("Request body must be valid JSON")

    market_id = _parse_object_id(payload.get("market_id"), "market_id")
    side = _parse_side(payload.get("side"))
    quantity = _parse_positive_quantity(payload.get("quantity"))

    return {
        "market_id": market_id,
        "side": side,
        "quantity": quantity,
    }


def extract_user_id_from_identity(identity):
    if isinstance(identity, str):
        return _parse_object_id(identity, "user_id")

    if isinstance(identity, dict):
        raw_user_id = identity.get("id") or identity.get("user_id")
        return _parse_object_id(raw_user_id, "user_id")

    raise ValueError("Invalid JWT identity")


def is_market_live(market_document):
    if not market_document:
        return False

    status = str(market_document.get("status", "")).strip().lower()
    end_time = market_document.get("end_time")

    if status != "open":
        return False

    if not isinstance(end_time, datetime):
        return False

    return end_time > datetime.utcnow()


def get_current_market_price(market_document, side):
    prices = calculate_market_prices(
        market_document.get("yes_pool", 0),
        market_document.get("no_pool", 0),
    )
    return prices["yes_price"] if side == "yes" else prices["no_price"]


def _serialize_market_snapshot(document):
    market = sanitize_market_document(document)
    prices = calculate_market_prices(
        document.get("yes_pool", 0),
        document.get("no_pool", 0),
    )
    market["yes_price"] = prices["yes_price"]
    market["no_price"] = prices["no_price"]
    return market


def execute_trade(db, mongo_client, user_identity, payload):
    parsed_payload = parse_trade_payload(payload)
    user_id = extract_user_id_from_identity(user_identity)

    users_collection = db["users"]
    markets_collection = db["markets"]
    trades_collection = db["trades"]

    with mongo_client.start_session() as session:
        with session.start_transaction():
            user_document = users_collection.find_one({"_id": user_id}, session=session)
            if not user_document:
                raise ValueError("User not found")

            market_document = markets_collection.find_one(
                {"_id": parsed_payload["market_id"]},
                session=session,
            )
            if not market_document:
                raise ValueError("Market not found")

            if not is_market_live(market_document):
                raise ValueError("Market is not live")

            price_per_share = get_current_market_price(market_document, parsed_payload["side"])
            total_cost = round(price_per_share * parsed_payload["quantity"], 4)

            wallet_balance = float(user_document.get("wallet_balance", 0))
            if wallet_balance < total_cost:
                raise ValueError("Insufficient wallet balance")

            updated_user = users_collection.find_one_and_update(
                {
                    "_id": user_id,
                    "wallet_balance": {"$gte": total_cost},
                },
                {
                    "$inc": {"wallet_balance": -total_cost},
                },
                return_document=ReturnDocument.AFTER,
                session=session,
            )
            if not updated_user:
                raise ValueError("Insufficient wallet balance")

            trade_document = build_trade_document(
                user_id=user_id,
                market_id=parsed_payload["market_id"],
                side=parsed_payload["side"],
                quantity=parsed_payload["quantity"],
                price_per_share=price_per_share,
                total_cost=total_cost,
                status="open",
                pnl=0.0,
                created_at=datetime.utcnow(),
                settled_at=None,
            )
            trade_result = trades_collection.insert_one(trade_document, session=session)

            pool_field = "yes_pool" if parsed_payload["side"] == "yes" else "no_pool"
            existing_trade = trades_collection.count_documents(
                {
                    "user_id": user_id,
                    "market_id": parsed_payload["market_id"],
                },
                limit=1,
                session=session,
            )
            traders_count_increment = 1 if existing_trade == 1 else 0

            updated_market = markets_collection.find_one_and_update(
                {"_id": parsed_payload["market_id"]},
                {
                    "$inc": {
                        pool_field: total_cost,
                        "volume": total_cost,
                        "traders_count": traders_count_increment,
                    }
                },
                return_document=ReturnDocument.AFTER,
                session=session,
            )
            if not updated_market:
                raise ValueError("Failed to update market")

            created_trade = trades_collection.find_one(
                {"_id": trade_result.inserted_id},
                session=session,
            )

    return {
        "trade": sanitize_trade_document(created_trade),
        "market": _serialize_market_snapshot(updated_market),
        "wallet_balance": round(float(updated_user.get("wallet_balance", 0)), 4),
    }


def list_user_trades(db, user_identity, status=None, page=1, page_size=10):
    user_id = extract_user_id_from_identity(user_identity)

    if status is not None:
        if not isinstance(status, str) or not status.strip():
            raise ValueError("Invalid status")
        normalized_status = status.strip().lower()
        if normalized_status not in {"open", "settled", "cancelled"}:
            raise ValueError("Invalid status")
    else:
        normalized_status = None

    try:
        page = int(page)
    except (TypeError, ValueError) as exc:
        raise ValueError("page must be a valid integer") from exc

    if page < 1:
        raise ValueError("page must be greater than or equal to 1")

    if page > 100000:
        raise ValueError("page is too large")

    query = {"user_id": user_id}
    if normalized_status:
        query["status"] = normalized_status

    trades_collection = db["trades"]
    markets_collection = db["markets"]

    skip = (page - 1) * page_size
    total = trades_collection.count_documents(query)

    documents = list(
        trades_collection.find(query)
        .sort([("created_at", -1)])
        .skip(skip)
        .limit(page_size)
    )

    market_ids = [document["market_id"] for document in documents if document.get("market_id")]
    market_map = {}

    if market_ids:
        market_documents = markets_collection.find({"_id": {"$in": market_ids}})
        market_map = {document["_id"]: _serialize_market_snapshot(document) for document in market_documents}

    trades = []
    for document in documents:
        serialized_trade = sanitize_trade_document(document)
        serialized_trade["market"] = market_map.get(document.get("market_id"))
        trades.append(serialized_trade)

    return {
        "trades": trades,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": total,
            "pages": (total + page_size - 1) // page_size,
        },
        "filters": {
            "status": normalized_status,
        },
    }
