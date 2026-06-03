import bcrypt
from bson import ObjectId
from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from models.user import build_user_document, sanitize_user_document
from utils.auth_helper import generate_token


auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/auth/register")
def register():
    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = (data.get("password") or "").strip()

    if not name or not email or not password:
        return jsonify({
            "success": False,
            "message": "Name, email, and password are required"
        }), 400

    if len(password) < 6:
        return jsonify({
            "success": False,
            "message": "Password must be at least 6 characters long"
        }), 400

    users = current_app.db["users"]
    existing_user = users.find_one({"email": email})
    if existing_user:
        return jsonify({
            "success": False,
            "message": "Email already registered"
        }), 409

    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    admin_email = current_app.config.get("ADMIN_EMAIL", "").strip().lower()
    role = "admin" if admin_email and email == admin_email else "user"

    user_doc = build_user_document(
        name=name,
        email=email,
        password_hash=password_hash,
        role=role,
        wallet_balance=1000.0
    )

    result = users.insert_one(user_doc)
    created_user = users.find_one({"_id": result.inserted_id})
    token = generate_token(str(result.inserted_id), role=role)

    return jsonify({
        "success": True,
        "message": "User registered successfully",
        "token": token,
        "user": sanitize_user_document(created_user)
    }), 201


@auth_bp.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    password = (data.get("password") or "").strip()

    if not email or not password:
        return jsonify({
            "success": False,
            "message": "Email and password are required"
        }), 400

    users = current_app.db["users"]
    user = users.find_one({"email": email})

    if not user:
        return jsonify({
            "success": False,
            "message": "Invalid email or password"
        }), 401

    password_hash = user.get("password_hash", "")
    if not bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8")):
        return jsonify({
            "success": False,
            "message": "Invalid email or password"
        }), 401

    token = generate_token(str(user["_id"]), role=user.get("role", "user"))

    return jsonify({
        "success": True,
        "message": "Login successful",
        "token": token,
        "user": sanitize_user_document(user)
    }), 200


@auth_bp.get("/auth/me")
@jwt_required()
def me():
    identity = get_jwt_identity()
    user_id = identity["sub"] if isinstance(identity, dict) else identity

    if not ObjectId.is_valid(user_id):
        return jsonify({
            "success": False,
            "message": "Invalid token"
        }), 401

    users = current_app.db["users"]
    user = users.find_one({"_id": ObjectId(user_id)})

    if not user:
        return jsonify({
            "success": False,
            "message": "User not found"
        }), 404

    return jsonify({
        "success": True,
        "user": sanitize_user_document(user)
    }), 200
