from datetime import datetime

MARKET_STATUSES = {"open", "closed", "resolved", "cancelled"}
MARKET_OUTCOMES = {"yes", "no", None}

MARKET_INDEXES = [
    {
        "keys": [("status", 1), ("end_time", 1)],
        "kwargs": {"name": "idx_market_status_end_time"},
    },
    {
        "keys": [("category", 1), ("created_at", -1)],
        "kwargs": {"name": "idx_market_category_created_at"},
    },
    {
        "keys": [("question", "text"), ("category", "text")],
        "kwargs": {"name": "idx_market_text_search"},
    },
]


def utc_now():
    return datetime.utcnow()


def market_schema_fields():
    return {
        "question": str,
        "category": str,
        "icon": str,
        "yes_price": float,
        "no_price": float,
        "yes_pool": float,
        "no_pool": float,
        "volume": float,
        "traders_count": int,
        "status": str,
        "end_time": datetime,
        "created_at": datetime,
        "resolved_outcome": (str, type(None)),
    }


def build_market_document(
    question,
    category,
    icon,
    yes_price,
    no_price,
    yes_pool=0.0,
    no_pool=0.0,
    volume=0.0,
    traders_count=0,
    status="open",
    end_time=None,
    created_at=None,
    resolved_outcome=None,
):
    status = status.lower().strip()
    if status not in MARKET_STATUSES:
        raise ValueError("Invalid market status")

    normalized_outcome = resolved_outcome.lower().strip() if isinstance(resolved_outcome, str) else resolved_outcome
    if normalized_outcome not in MARKET_OUTCOMES:
        raise ValueError("Invalid resolved outcome")

    return {
        "question": question.strip(),
        "category": category.strip(),
        "icon": icon.strip(),
        "yes_price": float(yes_price),
        "no_price": float(no_price),
        "yes_pool": float(yes_pool),
        "no_pool": float(no_pool),
        "volume": float(volume),
        "traders_count": int(traders_count),
        "status": status,
        "end_time": end_time,
        "created_at": created_at or utc_now(),
        "resolved_outcome": normalized_outcome,
    }


def sanitize_market_document(document):
    if not document:
        return None

    return {
        "id": str(document.get("_id")),
        "question": document.get("question"),
        "category": document.get("category"),
        "icon": document.get("icon"),
        "yes_price": float(document.get("yes_price", 0.0)),
        "no_price": float(document.get("no_price", 0.0)),
        "yes_pool": float(document.get("yes_pool", 0.0)),
        "no_pool": float(document.get("no_pool", 0.0)),
        "volume": float(document.get("volume", 0.0)),
        "traders_count": int(document.get("traders_count", 0)),
        "status": document.get("status"),
        "end_time": document.get("end_time"),
        "created_at": document.get("created_at"),
        "resolved_outcome": document.get("resolved_outcome"),
    }
