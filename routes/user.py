from collections import defaultdict
from bson import ObjectId
from flask import Blueprint, current_app, jsonify
from flask_jwt_extended import get_jwt_identity, jwt_required

user_bp = Blueprint("user", __name__)


@user_bp.get("/portfolio")
@jwt_required()
def portfolio():
    identity = get_jwt_identity()
    user_id = identity["sub"] if isinstance(identity, dict) else identity

    if not ObjectId.is_valid(user_id):
        return jsonify({
            "success": False,
            "message": "Invalid token"
        }), 401

    trades_collection = current_app.db["trades"]
    markets_collection = current_app.db["markets"]
    users_collection = current_app.db["users"]

    user = users_collection.find_one({"_id": ObjectId(user_id)})
    if not user:
        return jsonify({
            "success": False,
            "message": "User not found"
        }), 404

    trade_docs = list(trades_collection.find({"user_id": ObjectId(user_id)}))

    grouped = defaultdict(lambda: {
        "market_id": None,
        "question": None,
        "category": None,
        "yes_quantity": 0.0,
        "no_quantity": 0.0,
        "total_invested": 0.0,
        "current_value": 0.0,
        "estimated_pnl": 0.0
    })

    market_ids = list({trade["market_id"] for trade in trade_docs})
    market_docs = list(markets_collection.find({"_id": {"$in": market_ids}})) if market_ids else []
    markets_map = {str(market["_id"]): market for market in market_docs}

    for trade in trade_docs:
        market_key = str(trade["market_id"])
        market = markets_map.get(market_key)
        if not market:
            continue

        entry = grouped[market_key]
        entry["market_id"] = market_key
        entry["question"] = market.get("question")
        entry["category"] = market.get("category")

        quantity = float(trade.get("quantity", 0.0))
        total_cost = float(trade.get("total_cost", 0.0))
        side = trade.get("side")

        if side == "yes":
            entry["yes_quantity"] += quantity
        else:
            entry["no_quantity"] += quantity

        if trade.get("status") == "open":
            current_price = float(market.get("yes_price", 0.0) if side == "yes" else market.get("no_price", 0.0))
            current_value = round(current_price * quantity, 2)
            entry["current_value"] += current_value
            entry["estimated_pnl"] += current_value - total_cost
        else:
            resolved_outcome = market.get("resolved_outcome")
            payout = round(float(quantity) * 1.0 if resolved_outcome == side else 0.0, 2)
            entry["current_value"] += payout
            entry["estimated_pnl"] += trade.get("pnl", round(payout - total_cost, 2))

        entry["total_invested"] += total_cost

    holdings = []
    total_invested = 0.0
    total_current_value = 0.0
    total_estimated_pnl = 0.0

    for item in grouped.values():
        item["yes_quantity"] = round(item["yes_quantity"], 4)
        item["no_quantity"] = round(item["no_quantity"], 4)
        item["total_invested"] = round(item["total_invested"], 2)
        item["current_value"] = round(item["current_value"], 2)
        item["estimated_pnl"] = round(item["estimated_pnl"], 2)

        total_invested += item["total_invested"]
        total_current_value += item["current_value"]
        total_estimated_pnl += item["estimated_pnl"]

        holdings.append(item)

    holdings.sort(key=lambda x: x["question"] or "")

    return jsonify({
        "success": True,
        "wallet_balance": round(float(user.get("wallet_balance", 0.0)), 2),
        "summary": {
            "total_invested": round(total_invested, 2),
            "current_value": round(total_current_value, 2),
            "estimated_pnl": round(total_estimated_pnl, 2),
            "positions": len(holdings)
        },
        "holdings": holdings
    }), 200
