import os

from dotenv import load_dotenv

# Loads backend/.env (searching up from this file). Real environment variables win.
load_dotenv()

DEV_SECRET_KEY = "dev-only-secret-key-change-me-in-production-0123456789"


def normalize_database_url(url: str | None) -> str | None:
    """Neon hands out postgres:// or postgresql:// URLs; SQLAlchemy needs the psycopg 3 driver name."""
    if not url:
        return None
    url = url.strip().strip('"').strip("'")
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


def parse_origins(value: str | None):
    value = (value or "*").strip()
    if value == "*":
        return "*"
    return [origin.strip() for origin in value.split(",") if origin.strip()]


def load_config() -> dict:
    return {
        "SECRET_KEY": os.environ.get("SECRET_KEY") or DEV_SECRET_KEY,
        "SQLALCHEMY_DATABASE_URI": normalize_database_url(os.environ.get("DATABASE_URL")),
        # Neon suspends idle compute and drops connections: check before use, recycle often.
        "SQLALCHEMY_ENGINE_OPTIONS": {"pool_pre_ping": True, "pool_recycle": 300},
        "SQLALCHEMY_TRACK_MODIFICATIONS": False,
        "CORS_ORIGINS": parse_origins(os.environ.get("CORS_ORIGINS")),
        "JWT_EXPIRES_DAYS": 7,
        "MAX_CONTENT_LENGTH": 1024 * 1024,
    }
