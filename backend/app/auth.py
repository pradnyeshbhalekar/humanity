from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import current_app, g, request

from .errors import ApiError
from .extensions import db
from .models import User

ALGORITHM = "HS256"


def create_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "iat": now,
        "exp": now + timedelta(days=current_app.config["JWT_EXPIRES_DAYS"]),
    }
    return jwt.encode(payload, current_app.config["SECRET_KEY"], algorithm=ALGORITHM)


def _user_from_request(required: bool) -> User | None:
    """Return the user for the Bearer token. A missing token is fine when not required;
    a token that is present but invalid or expired is always a 401."""
    header = request.headers.get("Authorization", "").strip()
    if not header:
        if required:
            raise ApiError(401, "Please log in to continue")
        return None

    scheme, _, token = header.partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token:
        raise ApiError(401, "Authorization header must be 'Bearer <token>'")

    try:
        payload = jwt.decode(
            token,
            current_app.config["SECRET_KEY"],
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub"]},
        )
        user_id = int(payload["sub"])
    except jwt.ExpiredSignatureError:
        raise ApiError(401, "Your session has expired. Please log in again.")
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise ApiError(401, "Invalid token. Please log in again.")

    user = db.session.get(User, user_id)
    if user is None:
        raise ApiError(401, "Invalid token. Please log in again.")
    return user


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        g.user = _user_from_request(required=True)
        return view(*args, **kwargs)

    return wrapper


def role_required(role: str):
    def decorator(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            user = _user_from_request(required=True)
            if user.role != role:
                raise ApiError(403, f"Only {role}s can do this")
            g.user = user
            return view(*args, **kwargs)

        return wrapper

    return decorator


def auth_optional(view):
    """Sets g.user to the logged-in user, or None when no token was sent."""

    @wraps(view)
    def wrapper(*args, **kwargs):
        g.user = _user_from_request(required=False)
        return view(*args, **kwargs)

    return wrapper
