import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    MONGO_URI = os.getenv("MONGO_URI")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "*")
    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL")

    JWT_TOKEN_LOCATION = ["headers"]
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"
    JWT_ACCESS_TOKEN_EXPIRES = 60 * 60 * 24

    JSON_SORT_KEYS = False
    JWT_DECODE_OPTIONS = {"verify_sub": False}

    @classmethod
    def validate(cls):
        required = {
            "MONGO_URI": cls.MONGO_URI,
            "JWT_SECRET_KEY": cls.JWT_SECRET_KEY,
            "FRONTEND_ORIGIN": cls.FRONTEND_ORIGIN,
            "ADMIN_EMAIL": cls.ADMIN_EMAIL,
        }
        missing = [key for key, value in required.items() if not value]
        if missing:
            raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")
