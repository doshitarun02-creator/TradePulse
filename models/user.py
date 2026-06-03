from datetime import datetime

USER_ROLES = {"user", "admin"}

USER_INDEXES = [
    {
        "keys": [("email", 1)],
        "kwargs": {"unique": True, "name": "uniq_user_email"},
    },
    {
        "keys": [("role", 1), ("created_at", -1)],
        "kwargs": {"name": "idx_user_role_created_at"},
    },
]


def utc_now():
    return datetime.utcnow()


def user_schema_fields():
    return {
        "name": str,
        "email": str,
        "password_hash": str,
        "wallet_balance": float,
        "role": str,
        "created_at": datetime,
    }


def build_user_document(
    name,
    email,
    password_hash,
    wallet_balance=0.0,
    role="user",
    created_at=None,
):
    role = role.lower().strip()
    if role not in USER_ROLES:
        raise ValueError("Invalid user role")

    return {
        "name": name.strip(),
        "email": email.strip().lower(),
        "password_hash": password_hash,
        "wallet_balance": float(wallet_balance),
        "role": role,
        "created_at": created_at or utc_now(),
    }


def sanitize_user_document(document):
    if not document:
        return None

    return {
        "id": str(document.get("_id")),
        "name": document.get("name"),
        "email": document.get("email"),
        "wallet_balance": float(document.get("wallet_balance", 0.0)),
        "role": document.get("role"),
        "created_at": document.get("created_at"),
    }
