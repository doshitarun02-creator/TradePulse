from importlib import import_module

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from config import Config


jwt = JWTManager()


def setup_indexes(db):
    from models.user import USER_INDEXES
    from models.market import MARKET_INDEXES
    from models.trade import TRADE_INDEXES

    index_map = {
        "users": USER_INDEXES,
        "markets": MARKET_INDEXES,
        "trades": TRADE_INDEXES
    }

    for collection_name, indexes in index_map.items():
        for idx in indexes:
            try:
                db[collection_name].create_index(idx["keys"], **idx["kwargs"])
            except Exception as e:
                print(f"Error creating index on {collection_name}: {e}")


def create_app():
    Config.validate()

    app = Flask(__name__)
    app.config.from_object(Config)

    # Note: if frontend_origin is "*", credentials must be False.
    # Otherwise, specify origins exactly and supports_credentials=True.
    cors_origin = app.config["FRONTEND_ORIGIN"]
    supports_credentials = cors_origin != "*"

    CORS(
        app,
        resources={r"/api/*": {"origins": [cors_origin]}},
        supports_credentials=supports_credentials,
    )

    jwt.init_app(app)

    mongo_client = MongoClient(app.config["MONGO_URI"])
    app.mongo_client = mongo_client
    app.db = mongo_client.get_default_database()

    # Automatically set up indexes on startup
    setup_indexes(app.db)

    register_error_handlers(app)
    register_core_routes(app)
    register_blueprints(app)

    return app


def register_core_routes(app):
    @app.get("/health")
    def health():
        mongo_ok = False
        try:
            app.mongo_client.admin.command("ping")
            mongo_ok = True
        except PyMongoError:
            mongo_ok = False

        return jsonify(
            {
                "success": True,
                "message": "TradePulse backend is running",
                "data": {
                    "service": "TradePulse",
                    "mongo_connected": mongo_ok,
                    "admin_email": app.config["ADMIN_EMAIL"],
                },
            }
        ), 200

    @app.get("/api")
    def api_root():
        return jsonify(
            {
                "success": True,
                "message": "TradePulse API",
                "data": {
                    "version": "1.0.0",
                },
            }
        ), 200


def register_blueprints(app):
    blueprint_targets = [
        ("routes.auth", "auth_bp"),
        ("routes.user", "user_bp"),
        ("routes.admin", "admin_bp"),
        ("routes.markets", "markets_bp"),
        ("routes.trades", "trades_bp"),
    ]

    for module_path, blueprint_name in blueprint_targets:
        try:
            module = import_module(module_path)
            blueprint = getattr(module, blueprint_name)
            app.register_blueprint(blueprint, url_prefix="/api")
        except (ModuleNotFoundError, AttributeError):
            continue


def register_error_handlers(app):
    @app.errorhandler(404)
    def not_found(_error):
        return jsonify(
            {
                "success": False,
                "message": "Resource not found",
            }
        ), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify(
            {
                "success": False,
                "message": "Method not allowed",
            }
        ), 405

    @app.errorhandler(500)
    def internal_error(_error):
        return jsonify(
            {
                "success": False,
                "message": "Internal server error",
            }
        ), 500

    @jwt.unauthorized_loader
    def handle_missing_token(reason):
        return jsonify(
            {
                "success": False,
                "message": reason,
            }
        ), 401

    @jwt.invalid_token_loader
    def handle_invalid_token(reason):
        return jsonify(
            {
                "success": False,
                "message": reason,
            }
        ), 422

    @jwt.expired_token_loader
    def handle_expired_token(_jwt_header, _jwt_payload):
        return jsonify(
            {
                "success": False,
                "message": "Token has expired",
            }
        ), 401


app = create_app()


if __name__ == "__main__":
    import os
    app.run(host="0.0.0.0", port=5000, debug=os.getenv("FLASK_DEBUG", "true").lower() == "true")
