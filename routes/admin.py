from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import get_jwt, jwt_required

from utils.settlement import get_admin_stats, list_admin_users, settle_market, update_user_wallet

admin_bp = Blueprint("admin", __name__)


def success_response(message, data=None, status_code=200):
    payload = {
        "success": True,
        "message": message,
    }
    if data is not None:
        payload["data"] = data
    return jsonify(payload), status_code


def error_response(message, status_code=400):
    return jsonify({"success": False, "message": message}), status_code


def require_admin():
    claims = get_jwt()
    if not claims.get("is_admin", False):
        return False
    return True


@admin_bp.patch("/admin/markets/<market_id>/settle")
@jwt_required()
def settle_market_route(market_id):
    if not require_admin():
        return error_response("Admin access required", 403)

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Request body must be valid JSON", 400)

    resolved_outcome = payload.get("resolved_outcome")

    try:
        result = settle_market(
            db=current_app.db,
            mongo_client=current_app.mongo_client,
            market_id=market_id,
            resolved_outcome=resolved_outcome,
        )
    except ValueError as exc:
        message = str(exc)
        if message == "Market not found":
            return error_response(message, 404)
        return error_response(message, 400)
    except Exception:
        return error_response("Failed to settle market", 500)

    return success_response("Market settled successfully", result, 200)


@admin_bp.get("/admin/users")
@jwt_required()
def get_admin_users():
    if not require_admin():
        return error_response("Admin access required", 403)

    page = request.args.get("page", 1)
    limit = request.args.get("limit", 20)

    try:
        result = list_admin_users(
            db=current_app.db,
            page=page,
            limit=limit,
        )
    except ValueError as exc:
        return error_response(str(exc), 400)
    except Exception:
        return error_response("Failed to fetch users", 500)

    return success_response("Users fetched successfully", result, 200)


@admin_bp.patch("/admin/users/<user_id>/wallet")
@jwt_required()
def patch_user_wallet(user_id):
    if not require_admin():
        return error_response("Admin access required", 403)

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Request body must be valid JSON", 400)

    if "amount" not in payload:
        return error_response("amount is required", 400)

    try:
        user = update_user_wallet(
            db=current_app.db,
            user_id=user_id,
            amount=payload.get("amount"),
        )
    except ValueError as exc:
        message = str(exc)
        if message == "User not found":
            return error_response(message, 404)
        return error_response(message, 400)
    except Exception:
        return error_response("Failed to update wallet", 500)

    return success_response(
        "Wallet updated successfully",
        {"user": user},
        200,
    )


@admin_bp.get("/admin/stats")
@jwt_required()
def get_stats():
    if not require_admin():
        return error_response("Admin access required", 403)

    try:
        stats = get_admin_stats(db=current_app.db)
    except Exception:
        return error_response("Failed to fetch admin stats", 500)

    return success_response(
        "Admin stats fetched successfully",
        {"stats": stats},
        200,
    )
