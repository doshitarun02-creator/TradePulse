from datetime import datetime

from bson import ObjectId
from pymongo import ReturnDocument


VALID_OUTCOMES = {"yes", "no"}
VALID_TRADE_STATUSES = {"open", "settled", "cancelled"}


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


def _parse_outcome(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("resolved_outcome is required")

    outcome = value.strip().lower()
    if outcome not in VALID_OUTCOMES:
        raise ValueError("resolved_outcome must be yes or no")

    return outcome


def _parse_wallet_amount(value):
    try:
        amount = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError("amount must be a valid number") from exc

    if amount == 0:
        raise ValueError("amount must not be 0")

    return round(amount, 4)


def _serialize_user(document):
    return {
        "id": str(document["_id"]),
        "name": document.get("name"),
        "email": document.get("email"),
        "wallet_balance": round(float(document.get("wallet_balance", 0)), 4),
        "role": document.get("role"),
        "created_at": document.get("created_at"),
    }


def _serialize_market(document):
    return {
        "id": str(document["_id"]),
        "question": document.get("question"),
        "category": document.get("category"),
        "icon": document.get("icon"),
        "yes_price": float(document.get("yes_price", 0)),
        "no_price": float(document.get("no_price", 0)),
        "yes_pool": float(document.get("yes_pool", 0)),
        "no_pool": float(document.get("no_pool", 0)),
        "volume": float(document.get("volume", 0)),
        "traders_count": int(document.get("traders_count", 0)),
        "status": document.get("status"),
        "end_time": document.get("end_time"),
        "created_at": document.get("created_at"),
        "resolved_outcome": document.get("resolved_outcome"),
    }


def settle_market(db, mongo_client, market_id, resolved_outcome):
    market_object_id = _parse_object_id(market_id, "market_id")
    outcome = _parse_outcome(resolved_outcome)

    users_collection = db["users"]
    trades_collection = db["trades"]
    markets_collection = db["markets"]

    settled_count = 0
    winner_count = 0
    loser_count = 0
    total_payout = 0.0

    with mongo_client.start_session() as session:
        with session.start_transaction():
            market = markets_collection.find_one({"_id": market_object_id}, session=session)
            if not market:
                raise ValueError("Market not found")

            if str(market.get("status", "")).lower() == "settled":
                raise ValueError("Market already settled")

            winning_trades = list(
                trades_collection.find(
                    {
                        "market_id": market_object_id,
                        "status": "open",
                        "side": outcome,
                    },
                    session=session,
                )
            )

            losing_trades = list(
                trades_collection.find(
                    {
                        "market_id": market_object_id,
                        "status": "open",
                        "side": {"$ne": outcome},
                    },
                    session=session,
                )
            )

            # NOTE: Payout payout is quantity * 10 (since winning contract resolves to $10.00 / 10.0 total price)
            for trade in winning_trades:
                quantity = float(trade.get("quantity", 0))
                total_cost = float(trade.get("total_cost", 0))
                payout = round(quantity * 10, 4)
                pnl = round(payout - total_cost, 4)

                users_collection.update_one(
                    {"_id": trade["user_id"]},
                    {"$inc": {"wallet_balance": payout}},
                    session=session,
                )

                trades_collection.update_one(
                    {"_id": trade["_id"]},
                    {
                        "$set": {
                            "status": "settled",
                            "pnl": pnl,
                            "settled_at": datetime.utcnow(),
                        }
                    },
                    session=session,
                )

                winner_count += 1
                settled_count += 1
                total_payout += payout

            for trade in losing_trades:
                total_cost = float(trade.get("total_cost", 0))
                pnl = round(-total_cost, 4)

                trades_collection.update_one(
                    {"_id": trade["_id"]},
                    {
                        "$set": {
                            "status": "settled",
                            "pnl": pnl,
                            "settled_at": datetime.utcnow(),
                        }
                    },
                    session=session,
                )

                loser_count += 1
                settled_count += 1

            updated_market = markets_collection.find_one_and_update(
                {"_id": market_object_id},
                {
                    "$set": {
                        "status": "settled",
                        "resolved_outcome": outcome,
                        "yes_price": 10.0 if outcome == "yes" else 0.0,
                        "no_price": 10.0 if outcome == "no" else 0.0,
                    }
                },
                return_document=ReturnDocument.AFTER,
                session=session,
            )

    return {
        "market": _serialize_market(updated_market),
        "summary": {
            "settled_trades": settled_count,
            "winner_trades": winner_count,
            "loser_trades": loser_count,
            "total_payout": round(total_payout, 4),
        },
    }


def list_admin_users(db, page=1, limit=20):
    try:
        page = int(page)
        limit = int(limit)
    except (TypeError, ValueError) as exc:
        raise ValueError("page and limit must be integers") from exc

    if page < 1:
        raise ValueError("page must be greater than or equal to 1")

    if limit < 1 or limit > 100:
        raise ValueError("limit must be between 1 and 100")

    users_collection = db["users"]
    skip = (page - 1) * limit
    total = users_collection.count_documents({})

    documents = list(
        users_collection.find({})
        .sort([("created_at", -1)])
        .skip(skip)
        .limit(limit)
    )

    return {
        "users": [_serialize_user(document) for document in documents],
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit,
        },
    }


def update_user_wallet(db, user_id, amount):
    user_object_id = _parse_object_id(user_id, "user_id")
    wallet_delta = _parse_wallet_amount(amount)

    users_collection = db["users"]
    updated_user = users_collection.find_one_and_update(
        {"_id": user_object_id},
        {"$inc": {"wallet_balance": wallet_delta}},
        return_document=ReturnDocument.AFTER,
    )

    if not updated_user:
        raise ValueError("User not found")

    if float(updated_user.get("wallet_balance", 0)) < 0:
        users_collection.update_one(
            {"_id": user_object_id},
            {"$inc": {"wallet_balance": -wallet_delta}},
        )
        raise ValueError("Wallet balance cannot be negative")

    return _serialize_user(updated_user)


def get_admin_stats(db):
    users_collection = db["users"]
    markets_collection = db["markets"]
    trades_collection = db["trades"]

    user_count = users_collection.count_documents({})
    market_count = markets_collection.count_documents({})
    open_market_count = markets_collection.count_documents({"status": "open"})
    settled_market_count = markets_collection.count_documents({"status": "settled"})
    trade_count = trades_collection.count_documents({})
    open_trade_count = trades_collection.count_documents({"status": "open"})
    settled_trade_count = trades_collection.count_documents({"status": "settled"})

    trade_aggregates = list(
        trades_collection.aggregate(
            [
                {
                    "$group": {
                        "_id": None,
                        "total_volume": {"$sum": "$total_cost"},
                        "total_pnl": {"$sum": "$pnl"},
                    }
                }
            ]
        )
    )

    user_aggregates = list(
        users_collection.aggregate(
            [
                {
                    "$group": {
                        "_id": None,
                        "total_wallet_balance": {"$sum": "$wallet_balance"},
                    }
                }
            ]
        )
    )

    return {
        "users": {
            "total": user_count,
        },
        "markets": {
            "total": market_count,
            "open": open_market_count,
            "settled": settled_market_count,
        },
        "trades": {
            "total": trade_count,
            "open": open_trade_count,
            "settled": settled_trade_count,
            "total_volume": round(float(trade_aggregates[0]["total_volume"]), 4) if trade_aggregates else 0.0,
            "total_pnl": round(float(trade_aggregates[0]["total_pnl"]), 4) if trade_aggregates else 0.0,
        },
        "wallets": {
            "total_balance": round(float(user_aggregates[0]["total_wallet_balance"]), 4) if user_aggregates else 0.0,
        },
    }
