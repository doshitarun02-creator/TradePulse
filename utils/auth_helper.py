from functools import wraps
from bson import ObjectId
from flask import current_app, jsonify
from flask_jwt_extended import create_access_token, decode_token as jwt_decode_token, verify_jwt_in_request, get_jwt_identity, get_jwt


def generate_token(user_id, role="user"):
    is_admin = (role == "admin")
    return create_access_token(identity=str(user_id), additional_claims={"is_admin": is_admin})


def decode_token(token):
    return jwt_decode_token(token)


def admin_required():
    def wrapper(fn):
        @wraps(fn)
        def decorator(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            if not claims.get("is_admin", False):
                return jsonify({
                    "success": False,
                    "message": "Admin privilege required"
                }), 403

            return fn(*args, **kwargs)
        return decorator
    return wrapper
