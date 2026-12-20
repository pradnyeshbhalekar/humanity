import hmac
import secrets
from urllib.parse import quote, urlsplit

from flask import Blueprint, current_app, g, redirect, request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .. import google_api
from ..auth import (
    create_oauth_state,
    create_sign_in_ticket,
    create_token,
    login_required,
    read_oauth_state,
    read_sign_in_ticket,
    read_stale_oauth_state,
    STATE_LIFETIME,
)
from ..crypto import encrypt_token
from ..errors import ApiError
from ..extensions import db
from ..models import COUNSELOR_TYPES, MAX_STUDY_YEAR, ROLES, CounselorProfile, User
from ..validation import (
    json_body,
    normalize_institution,
    optional_bool,
    optional_int,
    optional_str,
    required_int,
    required_str,
)

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

# Cookie holding the OAuth state nonce, scoped to the Google sign-in routes.
STATE_COOKIE = "pc_google_state"
STATE_COOKIE_PATH = "/api/auth/google"

MAX_REDIRECT_LENGTH = 2000

PROFILE_FIELDS = (
    "type",
    "bio",
    "qualifications",
    "experience_years",
    "languages",
    "city",
    "address",
    "offers_online",
    "offers_offline",
)


def parse_counselor_fields(data: dict, current: dict | None = None) -> dict:
    """Validate Counselor fields. With `current` (existing values) only keys present in `data`
    are read: a partial update. Returns the merged profile fields plus "institution"."""
    partial = current is not None
    out = dict(current or {})

    def given(key):
        return key in data if partial else True

    if given("type"):
        if data.get("type") not in COUNSELOR_TYPES:
            raise ApiError(400, "type must be 'campus' or 'external'")
        out["type"] = data["type"]
    if given("institution"):
        out["institution"] = normalize_institution(optional_str(data, "institution", "Institution", 200))
    if given("bio"):
        out["bio"] = required_str(data, "bio", "Bio", 2000)
    if given("city"):
        out["city"] = required_str(data, "city", "City", 120)
    for key, label in (("qualifications", "Qualifications"), ("languages", "Languages"), ("address", "Address")):
        if given(key):
            out[key] = optional_str(data, key, label, 255)
    if given("experience_years"):
        out["experience_years"] = optional_int(data, "experience_years", "Experience (years)", 0, 80)
    for key, label in (("offers_online", "offers_online"), ("offers_offline", "offers_offline")):
        if given(key):
            out[key] = optional_bool(data, key, label)

    if out["type"] == "campus":
        if not out.get("institution"):
            raise ApiError(400, "Institution is required for campus counselors")
    else:
        out["institution"] = None
    if not (out["offers_online"] or out["offers_offline"]):
        raise ApiError(400, "Offer at least one of online or offline sessions")
    return out


def degree_field(data: dict) -> str:
    return required_str(data, "degree", "Degree", 120)


def year_field(data: dict) -> int:
    return required_int(data, "year", "Year of study", 1, MAX_STUDY_YEAR)


# ---------- Google sign-in ----------


def redirect_allowed(url) -> bool:
    """`url` must start with one of APP_REDIRECT_PREFIXES. A prefix that does not end in "/" or "://"
    must be followed by "/", "?", "#" or nothing, so http://localhost:8081 does not allow
    http://localhost:8081.evil.example."""
    if not isinstance(url, str) or not url or len(url) > MAX_REDIRECT_LENGTH:
        return False
    if any(ch.isspace() or ord(ch) < 32 for ch in url):
        return False
    for prefix in current_app.config["APP_REDIRECT_PREFIXES"]:
        if not url.startswith(prefix):
            continue
        if prefix.endswith(("/", "://")) or url[len(prefix):len(prefix) + 1] in ("", "/", "?", "#"):
            return True
    return False


def back_to_app(app_url: str, **fragment):
    """302 to the app with values in the URL fragment (never sent to any server)."""
    base = app_url.split("#", 1)[0]
    query = "&".join(f"{key}={quote(str(value), safe='')}" for key, value in fragment.items())
    return redirect(f"{base}#{query}", 302)


@bp.get("/google/start")
def google_start():
    role = request.args.get("role", "").strip() or "student"
    if role not in ROLES:
        raise ApiError(400, "role must be 'student' or 'counselor'")
    app_url = request.args.get("redirect", "").strip()
    if not redirect_allowed(app_url):
        raise ApiError(400, "redirect must be one of the app URLs allowed by APP_REDIRECT_PREFIXES")
    if not google_api.is_configured():
        raise ApiError(503, "Google sign-in is not configured on the server")
    nonce = secrets.token_urlsafe(24)
    response = redirect(google_api.build_auth_url(role, create_oauth_state(role, app_url, nonce)), 302)
    # Ties the sign-in to this browser. Lax: sent on Google's top-level redirect back to the callback.
    response.set_cookie(
        STATE_COOKIE,
        nonce,
        max_age=int(STATE_LIFETIME.total_seconds()),
        path=STATE_COOKIE_PATH,
        httponly=True,
        samesite="Lax",
        secure=request.is_secure,
    )
    return response


def _same_browser(state: dict) -> bool:
    cookie = request.cookies.get(STATE_COOKIE, "")
    return bool(cookie) and hmac.compare_digest(cookie, str(state.get("nonce", "")))


class SignInFailed(Exception):
    """Ends the callback with a redirect to <app>#error=<message>."""


def _store_calendar_access(user: User, tokens: dict) -> None:
    """Counselors only: keep the refresh token when Calendar access was granted. A sign-in that
    returns no refresh token (or no calendar scope) leaves the stored one alone."""
    if user.role != "counselor":
        return
    granted = str(tokens.get("scope") or "").split()
    refresh_token = tokens.get("refresh_token")
    if google_api.CALENDAR_SCOPE not in granted or not refresh_token:
        return
    encrypted = encrypt_token(refresh_token)
    if encrypted is None:
        current_app.logger.warning(
            "TOKEN_ENCRYPTION_KEY is missing or invalid: not storing Google Calendar access for user %s", user.id
        )
        return
    user.google_refresh_token = encrypted


def _google_picture(claims: dict) -> str | None:
    """The account's profile photo URL, if Google sent a sensible one."""
    url = str(claims.get("picture") or "")
    host = urlsplit(url).hostname or ""
    if url.startswith("https://") and host.endswith(".googleusercontent.com") and len(url) <= 500:
        return url
    return None


def _user_for_google_account(claims: dict, role: str) -> User:
    user = _find_or_create_google_user(claims, role)
    user.avatar_url = _google_picture(claims)
    return user


def _find_or_create_google_user(claims: dict, role: str) -> User:
    if not claims.get("email_verified"):
        raise SignInFailed("Your Google account's email address is not verified")
    sub = str(claims.get("sub") or "")
    email = str(claims.get("email") or "").strip().lower()
    if not sub or not email or len(email) > 254:
        raise SignInFailed("Google did not share a usable email address")

    user = db.session.execute(select(User).where(User.google_sub == sub)).scalar_one_or_none()
    if user is not None:
        return user
    user = db.session.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if user is not None:
        if user.google_sub is not None:
            raise SignInFailed("This email address is linked to a different Google account")
        user.google_sub = sub  # first Google sign-in for an existing account: link it
        return user

    name = " ".join(str(claims.get("name") or "").split())[:120] or email.split("@", 1)[0][:120]
    user = User(role=role, name=name, email=email, google_sub=sub)
    db.session.add(user)
    return user


@bp.get("/google/callback")
def google_callback():
    raw_state = request.args.get("state")
    state = read_oauth_state(raw_state)
    if state is None or state.get("role") not in ROLES or not redirect_allowed(state.get("redirect")):
        stale = read_stale_oauth_state(raw_state)
        if stale is None or not redirect_allowed(stale.get("redirect")):
            # Nothing we signed: there is no trusted place to send the browser back to.
            raise ApiError(400, "This sign-in link is invalid or has expired. Please start again from the app.")
        response = back_to_app(stale["redirect"], error="Sign-in took too long or was interrupted. Please try again.")
    else:
        response = _finish_callback(state, state["redirect"])
    response.delete_cookie(STATE_COOKIE, path=STATE_COOKIE_PATH)
    return response


def _finish_callback(state: dict, app_url: str):
    try:
        if not _same_browser(state):
            raise SignInFailed("Sign-in was started in a different browser or has expired. Please try again.")
        error = request.args.get("error")
        if error:
            raise SignInFailed(
                "Google sign-in was cancelled" if error == "access_denied" else "Google sign-in failed. Please try again."
            )
        code = request.args.get("code")
        if not code:
            raise SignInFailed("Google sign-in failed. Please try again.")
        if not google_api.is_configured():
            raise SignInFailed("Google sign-in is not configured on the server")

        try:
            tokens = google_api.exchange_code(code)
            claims = google_api.verify_id_token(tokens["id_token"])
        except google_api.GoogleError as exc:
            current_app.logger.warning("Google sign-in failed: %s", exc)
            raise SignInFailed("Could not complete Google sign-in. Please try again.")

        user = _user_for_google_account(claims, state["role"])
        _store_calendar_access(user, tokens)
        try:
            db.session.commit()
        except IntegrityError:  # lost a race with a parallel first sign-in for the same account
            db.session.rollback()
            raise SignInFailed("Something went wrong signing you in. Please try again.")
    except SignInFailed as exc:
        db.session.rollback()
        return back_to_app(app_url, error=str(exc))

    return back_to_app(app_url, ticket=create_sign_in_ticket(user))


@bp.post("/google/exchange")
def google_exchange():
    user_id = read_sign_in_ticket(json_body().get("ticket"))
    user = db.session.get(User, user_id) if user_id is not None else None
    if user is None:
        raise ApiError(401, "This sign-in has expired. Please sign in with Google again.")
    return {"token": create_token(user), "user": user.to_dict()}


# ---------- profile ----------


@bp.get("/me")
@login_required
def me():
    return {"user": g.user.to_dict()}


@bp.put("/me")
@login_required
def update_me():
    user: User = g.user
    data = json_body()

    name = required_str(data, "name", "Name", 120) if "name" in data else user.name
    phone = optional_str(data, "phone", "Phone", 32) if "phone" in data else user.phone

    if user.role == "student":
        institution = user.institution
        if "institution" in data:
            institution = normalize_institution(required_str(data, "institution", "Institution", 200))
        user.institution = institution
        if "degree" in data:
            user.degree = degree_field(data)
        if "year" in data:
            user.study_year = year_field(data)
    elif user.counselor_profile is None:
        # First time: the whole Counselor profile is required.
        fields = parse_counselor_fields(data)
        user.institution = fields.pop("institution")
        user.counselor_profile = CounselorProfile(**fields)
    else:
        profile = user.counselor_profile
        current = {key: getattr(profile, key) for key in PROFILE_FIELDS}
        current["institution"] = user.institution
        fields = parse_counselor_fields(data, current)
        user.institution = fields.pop("institution")
        for key, value in fields.items():
            setattr(profile, key, value)

    user.name = name
    user.phone = phone
    db.session.commit()
    return {"user": user.to_dict()}
