from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from utils.trade_engine import execute_trade, list_user_trades

trades_bp = Blueprint("trades", __name__)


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


@trades_bp.post("/trade")
@jwt_required()
def create_trade():
    identity = get_jwt_identity()
    payload = request.get_json(silent=True)

    try:
        result = execute_trade(
            db=current_app.db,
            mongo_client=current_app.mongo_client,
            user_identity=identity,
            payload=payload,
        )
    except ValueError as exc:
        message = str(exc)
        if message in {"User not found", "Market not found"}:
            return error_response(message, 404)
        if message in {"Insufficient wallet balance", "Market is not live"}:
            return error_response(message, 400)
        return error_response(message, 400)
    except Exception:
        return error_response("Trade execution failed", 500)

    return success_response(
        "Trade placed successfully",
        result,
        201,
    )


@trades_bp.get("/my-trades")
@jwt_required()
def get_my_trades():
    identity = get_jwt_identity()
    status = request.args.get("status")
    page = request.args.get("page", 1)

    try:
        result = list_user_trades(
            db=current_app.db,
            user_identity=identity,
            status=status,
            page=page,
            page_size=10,
        )
    except ValueError as exc:
        return error_response(str(exc), 400)
    except Exception:
        return error_response("Failed to fetch trades", 500)

    return success_response(
        "Trades fetched successfully",
        result,
        200,
    )
