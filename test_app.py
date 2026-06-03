import unittest
from unittest.mock import MagicMock, patch

# Mock MongoClient BEFORE importing create_app to avoid connection attempts
mock_mongo_client = MagicMock()
mock_db = MagicMock()
mock_mongo_client.get_default_database.return_value = mock_db

# Patch MongoClient in sys.modules or via patch
with patch("pymongo.MongoClient", return_value=mock_mongo_client):
    from app import create_app
    from models.user import sanitize_user_document
    from models.market import sanitize_market_document
    from models.trade import sanitize_trade_document
    from utils.auth_helper import generate_token

from bson import ObjectId
import bcrypt
from datetime import datetime, timezone


class TestTradePulseBackend(unittest.TestCase):
    def setUp(self):
        # Configure app in testing mode
        self.app = create_app()
        self.app.config["TESTING"] = True
        self.app.config["JWT_SECRET_KEY"] = "test-secret"
        self.app.config["ADMIN_EMAIL"] = "admin@test.com"
        self.client = self.app.test_client()

        # Re-mock db collections for isolation
        self.mock_db = MagicMock()
        self.app.db = self.mock_db
        self.app.mongo_client = mock_mongo_client

        self.mock_users = MagicMock()
        self.mock_markets = MagicMock()
        self.mock_trades = MagicMock()

        self.mock_db.__getitem__.side_effect = lambda key: {
            "users": self.mock_users,
            "markets": self.mock_markets,
            "trades": self.mock_trades
        }.get(key, MagicMock())

        # Configure session mock for transactions
        self.mock_session = MagicMock()
        self.mock_session.with_transaction.side_effect = lambda cb, *args, **kwargs: cb(self.mock_session)

        mock_session_cm = MagicMock()
        mock_session_cm.__enter__.return_value = self.mock_session
        mock_mongo_client.start_session.return_value = mock_session_cm

    def get_jwt_headers(self, user_id, role="user"):
        with self.app.app_context():
            token = generate_token(user_id, role=role)
        return {"Authorization": f"Bearer {token}"}

    def test_health_check(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json["success"])
        self.assertEqual(response.json["message"], "TradePulse backend is running")

    def test_register_validation(self):
        # 1. Missing fields
        response = self.client.post("/api/auth/register", json={})
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.json["success"])
        self.assertIn("required", response.json["message"])

        # 2. Password too short
        response = self.client.post("/api/auth/register", json={
            "name": "User",
            "email": "user@test.com",
            "password": "123"
        })
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.json["success"])
        self.assertIn("at least 6 characters", response.json["message"])

    def test_register_success(self):
        user_id = ObjectId()
        mock_user = {
            "_id": user_id,
            "name": "User One",
            "email": "user@test.com",
            "wallet_balance": 1000.0,
            "role": "user",
            "created_at": datetime.utcnow()
        }
        # First call is email check (None), second is getting the created user
        self.mock_users.find_one.side_effect = [None, mock_user]
        self.mock_users.insert_one.return_value.inserted_id = user_id

        response = self.client.post("/api/auth/register", json={
            "name": "User One",
            "email": "user@test.com",
            "password": "password123"
        })

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json["success"])
        self.assertEqual(response.json["user"]["email"], "user@test.com")
        self.assertIn("token", response.json)

    def test_login_invalid_credentials(self):
        # User not found
        self.mock_users.find_one.return_value = None

        response = self.client.post("/api/auth/login", json={
            "email": "wrong@test.com",
            "password": "password123"
        })
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.json["success"])

        # Wrong password
        hashed = bcrypt.hashpw(b"password123", bcrypt.gensalt()).decode("utf-8")
        self.mock_users.find_one.return_value = {
            "_id": ObjectId(),
            "email": "user@test.com",
            "password_hash": hashed
        }
        response = self.client.post("/api/auth/login", json={
            "email": "user@test.com",
            "password": "wrongpassword"
        })
        self.assertEqual(response.status_code, 401)

    def test_get_markets(self):
        market_id = ObjectId()
        mock_market = {
            "_id": market_id,
            "question": "Will BTC reach 100k?",
            "category": "Crypto",
            "yes_price": 0.60,
            "no_price": 0.40,
            "status": "open",
            "created_at": datetime.utcnow()
        }
        # find().sort() chaining mock
        mock_cursor = MagicMock()
        mock_cursor.sort.return_value = [mock_market]
        self.mock_markets.find.return_value = mock_cursor

        response = self.client.get("/api/markets")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json["success"])
        self.assertEqual(len(response.json["data"]["markets"]), 1)
        self.assertEqual(response.json["data"]["markets"][0]["question"], "Will BTC reach 100k?")

    def test_admin_create_market(self):
        admin_id = str(ObjectId())
        # Mock admin user lookup
        self.mock_users.find_one.return_value = {
            "_id": ObjectId(admin_id),
            "email": "admin@test.com",
            "role": "admin"
        }

        # Mock market insert & lookup
        market_id = ObjectId()
        self.mock_markets.insert_one.return_value.inserted_id = market_id
        self.mock_markets.find_one.return_value = {
            "_id": market_id,
            "question": "Will ETH reach 10k?",
            "category": "Crypto",
            "icon": "default-market",
            "yes_price": 0.50,
            "no_price": 0.50,
            "yes_pool": 0.0,
            "no_pool": 0.0,
            "volume": 0.0,
            "traders_count": 0,
            "status": "open",
            "resolved_outcome": None,
            "end_time": None,
            "created_at": datetime.utcnow()
        }

        future_iso_date = (datetime.utcnow().replace(year=datetime.utcnow().year + 1)).isoformat() + "Z"
        headers = self.get_jwt_headers(admin_id, role="admin")
        response = self.client.post("/api/admin/markets", json={
            "question": "Will Ethereum reach 10k?",
            "category": "Crypto",
            "icon": "eth-logo",
            "yes_pool": 100.0,
            "no_pool": 100.0,
            "end_time": future_iso_date
        }, headers=headers)

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json["success"])
        self.assertEqual(response.json["data"]["market"]["question"], "Will ETH reach 10k?")

    def test_place_trade_insufficient_funds(self):
        user_id = str(ObjectId())
        market_id = str(ObjectId())

        # Mock user details
        self.mock_users.find_one.return_value = {
            "_id": ObjectId(user_id),
            "wallet_balance": 1.0,  # $1.00 balance
            "role": "user"
        }

        # Mock market details
        self.mock_markets.find_one.return_value = {
            "_id": ObjectId(market_id),
            "yes_price": 0.60,
            "no_price": 0.40,
            "status": "open",
            "end_time": datetime.utcnow().replace(year=datetime.utcnow().year + 1)
        }

        headers = self.get_jwt_headers(user_id)
        # Cost is 0.60 * 10 = $6.00
        response = self.client.post("/api/trade", json={
            "market_id": market_id,
            "side": "yes",
            "quantity": 10
        }, headers=headers)

        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.json["success"])
        self.assertIn("Insufficient wallet balance", response.json["message"])

    def test_place_trade_success(self):
        user_id = str(ObjectId())
        market_id = str(ObjectId())
        trade_id = ObjectId()

        user_before = {
            "_id": ObjectId(user_id),
            "wallet_balance": 100.0,
            "role": "user"
        }
        user_after = {
            "_id": ObjectId(user_id),
            "wallet_balance": 94.0,  # deducted $6.00
            "role": "user"
        }

        self.mock_users.find_one.side_effect = [user_before, user_after]
        self.mock_users.find_one_and_update.return_value = user_after

        self.mock_markets.find_one.return_value = {
            "_id": ObjectId(market_id),
            "yes_price": 0.60,
            "no_price": 0.40,
            "yes_pool": 0.0,
            "no_pool": 0.0,
            "volume": 0.0,
            "traders_count": 0,
            "status": "open",
            "end_time": datetime.utcnow().replace(year=datetime.utcnow().year + 1)
        }
        self.mock_markets.find_one_and_update.return_value = {
            "_id": ObjectId(market_id),
            "yes_price": 0.60,
            "no_price": 0.40,
            "yes_pool": 6.0,
            "no_pool": 0.0,
            "volume": 6.0,
            "traders_count": 1,
            "status": "open",
            "end_time": datetime.utcnow().replace(year=datetime.utcnow().year + 1)
        }

        # Mock trade sequence: existing trade check (None), then created trade check (trade_doc)
        trade_doc = {
            "_id": trade_id,
            "user_id": ObjectId(user_id),
            "market_id": ObjectId(market_id),
            "side": "yes",
            "quantity": 10.0,
            "price_per_share": 0.60,
            "total_cost": 6.00,
            "status": "open",
            "pnl": 0.0,
            "created_at": datetime.utcnow(),
            "settled_at": None
        }
        self.mock_trades.count_documents.return_value = 0
        self.mock_trades.find_one.return_value = trade_doc
        self.mock_trades.insert_one.return_value.inserted_id = trade_id

        headers = self.get_jwt_headers(user_id)
        response = self.client.post("/api/trade", json={
            "market_id": market_id,
            "side": "yes",
            "quantity": 10
        }, headers=headers)

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json["success"])
        self.assertEqual(response.json["data"]["trade"]["side"], "yes")
        self.assertEqual(response.json["data"]["wallet_balance"], 94.0)

    def test_resolve_market_success(self):
        admin_id = str(ObjectId())
        market_id = str(ObjectId())
        trade_id = ObjectId()
        user_id = ObjectId()

        # Mock admin verify
        self.mock_users.find_one.return_value = {
            "_id": ObjectId(admin_id),
            "email": "admin@test.com",
            "role": "admin"
        }

        # Mock market lookup inside transaction
        self.mock_markets.find_one.return_value = {
            "_id": ObjectId(market_id),
            "question": "Will BTC reach 100k?",
            "category": "Crypto",
            "yes_price": 0.60,
            "no_price": 0.40,
            "status": "open"
        }

        self.mock_markets.find_one_and_update.return_value = {
            "_id": ObjectId(market_id),
            "question": "Will BTC reach 100k?",
            "category": "Crypto",
            "yes_price": 10.0,
            "no_price": 0.0,
            "status": "settled",
            "resolved_outcome": "yes"
        }

        # Mock open trades query
        open_trades = [{
            "_id": trade_id,
            "user_id": user_id,
            "market_id": ObjectId(market_id),
            "side": "yes",
            "quantity": 10.0,
            "price_per_share": 0.60,
            "total_cost": 6.00,
            "status": "open",
            "pnl": 0.0,
            "created_at": datetime.utcnow()
        }]
        self.mock_trades.find.side_effect = [open_trades, []]

        headers = self.get_jwt_headers(admin_id, role="admin")
        response = self.client.patch(f"/api/admin/markets/{market_id}/settle", json={
            "resolved_outcome": "yes"
        }, headers=headers)

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json["success"])
        self.assertEqual(response.json["message"], "Market settled successfully")


if __name__ == "__main__":
    unittest.main()
