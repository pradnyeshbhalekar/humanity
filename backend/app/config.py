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


def parse_list(value: str | None) -> list[str]:
    return [item.strip() for item in (value or "").split(",") if item.strip()]


def env(name: str, default: str | None = None) -> str | None:
    """A trimmed environment variable; blank counts as unset."""
    value = (os.environ.get(name) or "").strip()
    return value or default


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
        # Google sign-in (OAuth web client) and Calendar sync. See README "Google sign-in and Calendar setup".
        "GOOGLE_CLIENT_ID": env("GOOGLE_CLIENT_ID"),
        "GOOGLE_CLIENT_SECRET": env("GOOGLE_CLIENT_SECRET"),
        "GOOGLE_REDIRECT_URI": env("GOOGLE_REDIRECT_URI", "http://localhost:8000/api/auth/google/callback"),
        # Where the API may send the browser back after sign-in (URL prefixes).
        "APP_REDIRECT_PREFIXES": parse_list(env("APP_REDIRECT_PREFIXES", "http://localhost:8081,positivecampus://")),
        # Fernet key that encrypts Google refresh tokens at rest. Unset: Calendar sync is off.
        "TOKEN_ENCRYPTION_KEY": env("TOKEN_ENCRYPTION_KEY"),
    }
