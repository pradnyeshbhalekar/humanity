from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import current_app, g, request

from .errors import ApiError
from .extensions import db
from .models import User

ALGORITHM = "HS256"

# Every JWT we sign carries a `purpose`, so a token minted for one job is useless for another:
# a session token is not a sign-in ticket or an OAuth state, and vice versa.
SESSION = "session"
OAUTH_STATE = "google_oauth_state"
SIGN_IN_TICKET = "sign_in_ticket"

STATE_LIFETIME = timedelta(minutes=10)
TICKET_LIFETIME = timedelta(minutes=2)


def _sign(purpose: str, lifetime: timedelta, **claims) -> str:
    now = datetime.now(timezone.utc)
    payload = {**claims, "purpose": purpose, "iat": now, "exp": now + lifetime}
    return jwt.encode(payload, current_app.config["SECRET_KEY"], algorithm=ALGORITHM)


def _read(token, purpose: str, required: tuple = ()) -> dict | None:
    """Claims of a valid, unexpired token signed for `purpose`; None otherwise."""
    if not isinstance(token, str) or not token:
        return None
    try:
        payload = jwt.decode(
            token,
            current_app.config["SECRET_KEY"],
            algorithms=[ALGORITHM],
            options={"require": ["exp", "purpose", *required]},
        )
    except jwt.InvalidTokenError:
        return None
    return payload if payload.get("purpose") == purpose else None


def create_token(user: User) -> str:
    """Session token sent as `Authorization: Bearer <token>`."""
    return _sign(
        SESSION, timedelta(days=current_app.config["JWT_EXPIRES_DAYS"]), sub=str(user.id), role=user.role
    )


def create_oauth_state(role: str, redirect: str, nonce: str) -> str:
    """`nonce` is also set as a cookie in the browser that starts sign-in; the callback checks they
    match, so a sign-in started elsewhere (login CSRF) can't be finished in someone else's browser."""
    return _sign(OAUTH_STATE, STATE_LIFETIME, role=role, redirect=redirect, nonce=nonce)


def read_oauth_state(token) -> dict | None:
    return _read(token, OAUTH_STATE, ("role", "redirect", "nonce"))


def read_stale_oauth_state(token) -> dict | None:
    """A state we signed that is no longer usable (expired, or from before a format change).
    Only for sending the person back to the app with a message: its redirect is still ours."""
    if not isinstance(token, str) or not token:
        return None
    try:
        payload = jwt.decode(
            token,
            current_app.config["SECRET_KEY"],
            algorithms=[ALGORITHM],
            options={"verify_exp": False, "require": ["purpose", "redirect"]},
        )
    except jwt.InvalidTokenError:
        return None
    return payload if payload.get("purpose") == OAUTH_STATE else None


def create_sign_in_ticket(user: User) -> str:
    return _sign(SIGN_IN_TICKET, TICKET_LIFETIME, sub=str(user.id))


def read_sign_in_ticket(token) -> int | None:
    """User id from a valid ticket, else None."""
    payload = _read(token, SIGN_IN_TICKET, ("sub",))
    try:
        return int(payload["sub"]) if payload else None
    except (TypeError, ValueError):
        return None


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
        # Tokens issued before `purpose` existed have none; anything else must be a session token.
        if payload.get("purpose", SESSION) != SESSION:
            raise jwt.InvalidTokenError("not a session token")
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
