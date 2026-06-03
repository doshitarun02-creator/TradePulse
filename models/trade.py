from datetime import datetime

TRADE_SIDES = {"yes", "no"}
TRADE_STATUSES = {"open", "settled", "cancelled"}

TRADE_INDEXES = [
    {
        "keys": [("user_id", 1), ("created_at", -1)],
        "kwargs": {"name": "idx_trade_user_created_at"},
    },
    {
        "keys": [("market_id", 1), ("created_at", -1)],
        "kwargs": {"name": "idx_trade_market_created_at"},
    },
    {
        "keys": [("status", 1), ("settled_at", -1)],
        "kwargs": {"name": "idx_trade_status_settled_at"},
    },
]


def utc_now():
    return datetime.utcnow()


def trade_schema_fields():
    return {
        "user_id": object,
        "market_id": object,
        "side": str,
        "quantity": float,
        "price_per_share": float,
        "total_cost": float,
        "status": str,
        "pnl": float,
        "created_at": datetime,
        "settled_at": (datetime, type(None)),
    }


def build_trade_document(
    user_id,
    market_id,
    side,
    quantity,
    price_per_share,
    total_cost=None,
    status="open",
    pnl=0.0,
    created_at=None,
    settled_at=None,
):
    side = side.lower().strip()
    status = status.lower().strip()

    if side not in TRADE_SIDES:
        raise ValueError("Invalid trade side")

    if status not in TRADE_STATUSES:
        raise ValueError("Invalid trade status")

    quantity = float(quantity)
    price_per_share = float(price_per_share)
    computed_total_cost = float(total_cost) if total_cost is not None else quantity * price_per_share

    return {
        "user_id": user_id,
        "market_id": market_id,
        "side": side,
        "quantity": quantity,
        "price_per_share": price_per_share,
        "total_cost": computed_total_cost,
        "status": status,
        "pnl": float(pnl),
        "created_at": created_at or utc_now(),
        "settled_at": settled_at,
    }


def sanitize_trade_document(document):
    if not document:
        return None

    return {
        "id": str(document.get("_id")),
        "user_id": str(document.get("user_id")),
        "market_id": str(document.get("market_id")),
        "side": document.get("side"),
        "quantity": float(document.get("quantity", 0.0)),
        "price_per_share": float(document.get("price_per_share", 0.0)),
        "total_cost": float(document.get("total_cost", 0.0)),
        "status": document.get("status"),
        "pnl": float(document.get("pnl", 0.0)),
        "created_at": document.get("created_at"),
        "settled_at": document.get("settled_at"),
    }
