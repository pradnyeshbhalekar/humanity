from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlsplit

import jwt
import pytest
from sqlalchemy import func, select

from app import google_api
from app.auth import create_oauth_state, create_sign_in_ticket, create_token
from app.extensions import db
from app.models import User
from tests.conftest import (
    APP_URL,
    TEST_SECRET_KEY,
    auth,
    counselor_body,
    new_user,
    register_counselor,
    register_student,
    stored_user,
)

USER_KEYS = [
    "id", "role", "name", "email", "avatar_url", "phone", "institution", "degree", "year", "created_at",
    "profile_complete", "calendar_connected", "counselor",
]
COUNSELOR_KEYS = [
    "id", "name", "email", "type", "institution", "bio", "qualifications", "experience_years",
    "languages", "city", "address", "offers_online", "offers_offline",
]
CALENDAR = "https://www.googleapis.com/auth/calendar.events"
BASIC_SCOPE = "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile"


class FakeGoogle:
    """Stands in for Google's token endpoint and ID token check."""

    def __init__(self):
        self.claims = {"sub": "google-sub-1", "email": "Asha.Rao@Gmail.com", "email_verified": True, "name": "Asha Rao"}
        self.tokens = {"access_token": "access", "id_token": "id-token", "scope": BASIC_SCOPE}
        self.codes = []
        self.error = None

    def grant(self, calendar: bool, refresh_token: str | None = None):
        self.tokens = {"access_token": "access", "id_token": "id-token"}
        self.tokens["scope"] = f"{BASIC_SCOPE} {CALENDAR}" if calendar else BASIC_SCOPE
        if refresh_token:
            self.tokens["refresh_token"] = refresh_token

    def exchange_code(self, code):
        self.codes.append(code)
        if self.error:
            raise self.error
        return dict(self.tokens)

    def verify_id_token(self, token):
        assert token == "id-token"
        return dict(self.claims)


@pytest.fixture
def google(monkeypatch):
    fake = FakeGoogle()
    monkeypatch.setattr(google_api, "exchange_code", fake.exchange_code)
    monkeypatch.setattr(google_api, "verify_id_token", fake.verify_id_token)
    return fake


def start(client, role="student", redirect=APP_URL):
    params = {"redirect": redirect} if redirect is not None else {}
    if role is not None:
        params["role"] = role
    return client.get("/api/auth/google/start", query_string=params)


def query_of(location: str) -> dict:
    return {key: values[0] for key, values in parse_qs(urlsplit(location).query).items()}


def state_for(client, role="student", redirect=APP_URL) -> str:
    response = start(client, role, redirect)
    assert response.status_code == 302, response.get_json()
    return query_of(response.headers["Location"])["state"]


def callback(client, state, **params):
    params = {"code": "auth-code", **params}
    if state is not None:
        params["state"] = state
    return client.get("/api/auth/google/callback", query_string=params)


def fragment(response, app_url=APP_URL) -> dict:
    assert response.status_code == 302, response.get_json()
    base, _, frag = response.headers["Location"].partition("#")
    assert base == app_url
    return {key: values[0] for key, values in parse_qs(frag).items()}


def exchange(client, ticket):
    return client.post("/api/auth/google/exchange", json={"ticket": ticket})


def sign_in(client, role="student"):
    """Run the whole flow; returns (session token, user dict)."""
    ticket = fragment(callback(client, state_for(client, role)))["ticket"]
    response = exchange(client, ticket)
    assert response.status_code == 200, response.get_json()
    data = response.get_json()
    return data["token"], data["user"]


def signed(claims: dict, key: str = TEST_SECRET_KEY, lifetime=timedelta(minutes=5)) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"iat": now, "exp": now + lifetime, **claims}, key, algorithm="HS256")


def user_count(client) -> int:
    with client.application.app_context():
        return db.session.execute(select(func.count(User.id))).scalar_one()


# ---------- GET /api/auth/google/start ----------


def test_start_for_students_asks_only_for_sign_in(client):
    response = start(client, "student")
    assert response.status_code == 302
    location = response.headers["Location"]
    assert location.startswith("https://accounts.google.com/o/oauth2/v2/auth?")
    query = query_of(location)
    assert query["client_id"] == "test-client-id.apps.googleusercontent.com"
    assert query["redirect_uri"] == "http://localhost:8000/api/auth/google/callback"
    assert query["response_type"] == "code"
    assert query["scope"] == "openid email profile"
    assert not {"access_type", "prompt", "include_granted_scopes"} & set(query)

    state = jwt.decode(query["state"], TEST_SECRET_KEY, algorithms=["HS256"])
    assert (state["purpose"], state["role"], state["redirect"]) == ("google_oauth_state", "student", APP_URL)
    assert state["exp"] - state["iat"] == 600


def test_start_for_counselors_asks_for_calendar(client):
    query = query_of(start(client, "counselor").headers["Location"])
    assert query["scope"] == f"openid email profile {CALENDAR}"
    assert (query["access_type"], query["prompt"], query["include_granted_scopes"]) == ("offline", "consent", "true")
    assert jwt.decode(query["state"], TEST_SECRET_KEY, algorithms=["HS256"])["role"] == "counselor"


def test_start_role_defaults_to_student(client):
    query = query_of(start(client, role=None).headers["Location"])
    assert query["scope"] == "openid email profile"


@pytest.mark.parametrize(
    "redirect",
    ["http://localhost:8081", "http://localhost:8081/auth?x=1", "positivecampus://auth", "exp://192.168.1.5:8081/--/auth"],
)
def test_start_accepts_allowed_redirects(client, redirect):
    assert start(client, redirect=redirect).status_code == 302


@pytest.mark.parametrize(
    "redirect",
    [
        None,
        "",
        "https://evil.example/auth",
        "http://localhost:8081.evil.example/auth",
        "http://localhost:80819/auth",
        "javascript:alert(1)",
        "positivecampus:/auth",
        "http://localhost:8081/a b",
        "http://localhost:8081/" + "a" * 2000,
    ],
)
def test_start_rejects_other_redirects(client, redirect):
    response = start(client, redirect=redirect)
    assert response.status_code == 400
    assert "redirect" in response.get_json()["error"]


def test_start_rejects_unknown_role(client):
    response = start(client, role="admin")
    assert response.status_code == 400
    assert response.get_json() == {"error": "role must be 'student' or 'counselor'"}


@pytest.mark.parametrize("key", ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"])
def test_start_is_503_when_google_is_not_configured(client, app, monkeypatch, key):
    monkeypatch.setitem(app.config, key, None)
    response = start(client)
    assert response.status_code == 503
    assert response.get_json() == {"error": "Google sign-in is not configured on the server"}


# ---------- GET /api/auth/google/callback ----------


def test_first_sign_in_creates_a_student(client, google):
    response = callback(client, state_for(client, "student"))
    ticket = fragment(response)["ticket"]
    assert google.codes == ["auth-code"]

    claims = jwt.decode(ticket, TEST_SECRET_KEY, algorithms=["HS256"])
    assert claims["purpose"] == "sign_in_ticket" and claims["exp"] - claims["iat"] == 120

    response = exchange(client, ticket)
    assert response.status_code == 200
    token, user = response.get_json()["token"], response.get_json()["user"]
    assert list(user) == USER_KEYS
    assert (user["role"], user["name"], user["email"]) == ("student", "Asha Rao", "asha.rao@gmail.com")
    assert user["profile_complete"] is False and user["calendar_connected"] is False
    assert (user["institution"], user["degree"], user["year"], user["counselor"]) == (None, None, None, None)
    assert stored_user(client, user["id"])["google_sub"] == "google-sub-1"

    assert client.get("/api/auth/me", headers=auth(token)).get_json() == {"user": user}


def test_sign_in_keeps_the_google_photo_up_to_date(client, google):
    google.claims["picture"] = "https://lh3.googleusercontent.com/a/photo-1=s96-c"
    _, user = sign_in(client)
    assert user["avatar_url"] == "https://lh3.googleusercontent.com/a/photo-1=s96-c"

    google.claims["picture"] = "https://lh3.googleusercontent.com/a/photo-2=s96-c"
    _, user = sign_in(client)
    assert user["avatar_url"] == "https://lh3.googleusercontent.com/a/photo-2=s96-c"

    for bad in ("http://lh3.googleusercontent.com/a/x", "https://evil.example/a.png", None):
        google.claims["picture"] = bad
        _, user = sign_in(client)
        assert user["avatar_url"] is None


def test_first_sign_in_as_counselor_with_calendar(client, google):
    google.grant(calendar=True, refresh_token="refresh-1")
    _, user = sign_in(client, "counselor")
    assert user["role"] == "counselor"
    assert user["profile_complete"] is False and user["counselor"] is None
    assert user["calendar_connected"] is True

    stored = stored_user(client, user["id"])
    assert stored["google_refresh_token"] != "refresh-1"  # encrypted at rest
    assert stored["calendar_refresh_token"] == "refresh-1"


@pytest.mark.parametrize(
    "calendar, refresh_token",
    [(False, "refresh-1"), (True, None)],  # calendar box unticked; no refresh token came back
)
def test_counselor_without_calendar_access(client, google, calendar, refresh_token):
    google.grant(calendar=calendar, refresh_token=refresh_token)
    _, user = sign_in(client, "counselor")
    assert user["calendar_connected"] is False
    assert stored_user(client, user["id"])["google_refresh_token"] is None


def test_refresh_token_is_kept_until_a_new_one_arrives(client, google):
    google.grant(calendar=True, refresh_token="refresh-1")
    _, user = sign_in(client, "counselor")

    google.grant(calendar=True)  # a later consent that returns no refresh token
    assert sign_in(client, "counselor")[1]["calendar_connected"] is True
    google.grant(calendar=False)  # signing in from the student button
    _, again = sign_in(client, "student")
    assert (again["id"], again["role"], again["calendar_connected"]) == (user["id"], "counselor", True)
    assert stored_user(client, user["id"])["calendar_refresh_token"] == "refresh-1"

    google.grant(calendar=True, refresh_token="refresh-2")  # reconnecting
    sign_in(client, "counselor")
    assert stored_user(client, user["id"])["calendar_refresh_token"] == "refresh-2"


def test_existing_user_is_found_by_google_account_and_keeps_role(client, google):
    _, student = register_student(client, email="asha@college.in")
    google.claims.update(sub="google-asha@college.in", email="asha.new@gmail.com")  # email changed at Google
    google.grant(calendar=True, refresh_token="refresh-1")
    _, user = sign_in(client, "counselor")
    assert (user["id"], user["role"], user["email"]) == (student["id"], "student", "asha@college.in")
    assert user["profile_complete"] is True and user["calendar_connected"] is False
    assert stored_user(client, user["id"])["google_refresh_token"] is None  # students never store one
    assert user_count(client) == 1


def test_existing_account_is_linked_by_email(client, google):
    _, existing = register_student(client, email="asha@demo.in", google_sub=None)
    google.claims.update(sub="sub-xyz", email="Asha@Demo.in")
    _, user = sign_in(client)
    assert user["id"] == existing["id"] and user["profile_complete"] is True
    assert stored_user(client, user["id"])["google_sub"] == "sub-xyz"


def test_email_linked_to_another_google_account(client, google):
    register_student(client, email="asha@demo.in")  # linked to google-asha@demo.in
    google.claims.update(sub="someone-else", email="asha@demo.in")
    response = callback(client, state_for(client))
    assert fragment(response) == {"error": "This email address is linked to a different Google account"}


def test_unverified_email_is_refused(client, google):
    google.claims["email_verified"] = False
    response = callback(client, state_for(client))
    assert "error=Your%20Google%20account%27s%20email%20address%20is%20not%20verified" in response.headers["Location"]
    assert fragment(response) == {"error": "Your Google account's email address is not verified"}
    assert user_count(client) == 0


def test_cancelled_at_google(client, google):
    response = client.get(
        "/api/auth/google/callback", query_string={"state": state_for(client), "error": "access_denied"}
    )
    assert fragment(response) == {"error": "Google sign-in was cancelled"}
    assert google.codes == []


def test_missing_code(client, google):
    response = client.get("/api/auth/google/callback", query_string={"state": state_for(client)})
    assert fragment(response) == {"error": "Google sign-in failed. Please try again."}


def test_google_failure_during_code_exchange(client, google):
    google.error = google_api.GoogleError("invalid_grant")
    response = callback(client, state_for(client))
    assert fragment(response) == {"error": "Could not complete Google sign-in. Please try again."}
    assert user_count(client) == 0


def test_ticket_goes_back_to_native_app_and_drops_old_fragment(client, google):
    response = callback(client, state_for(client, redirect="positivecampus://auth"))
    assert "ticket" in fragment(response, "positivecampus://auth")

    response = callback(client, state_for(client, redirect=f"{APP_URL}#stale"))
    assert list(fragment(response)) == ["ticket"]


def bad_states(client):
    _, user = register_student(client)
    with client.application.app_context():
        session_token = create_token(db.session.get(User, user["id"]))
        ticket = create_sign_in_ticket(db.session.get(User, user["id"]))
    good = {"purpose": "google_oauth_state", "role": "student", "redirect": APP_URL}
    return {
        "missing": None,
        "garbage": "not-a-jwt",
        "expired": signed(good, lifetime=timedelta(seconds=-1)),
        "other key": signed(good, key="another-secret-key-that-is-at-least-32-bytes"),
        "session token": session_token,
        "sign-in ticket": ticket,
        "disallowed redirect": signed({**good, "redirect": "https://evil.example"}),
        "unknown role": signed({**good, "role": "admin"}),
    }


def test_start_sets_a_browser_binding_cookie(client):
    response = start(client)
    cookie = response.headers["Set-Cookie"]
    assert cookie.startswith("pc_google_state=")
    assert "HttpOnly" in cookie and "SameSite=Lax" in cookie and "Path=/api/auth/google" in cookie


def test_callback_refuses_a_sign_in_started_in_another_browser(client, google):
    # Login CSRF: an attacker starts sign-in in their own browser and sends the victim the callback URL.
    attacker = client.application.test_client()
    state = state_for(attacker)
    for name, cookie in {"no cookie": None, "someone else's cookie": "attacker-nonce"}.items():
        client.delete_cookie("pc_google_state", path="/api/auth/google")
        if cookie:
            client.set_cookie("pc_google_state", cookie, path="/api/auth/google")
        result = fragment(callback(client, state))
        assert "ticket" not in result, name
        assert "different browser" in result["error"], name
    assert google.codes == []  # the code is never exchanged


def test_callback_clears_the_cookie(client, google):
    state = state_for(client)
    response = callback(client, state)
    assert "ticket" in fragment(response)
    assert "pc_google_state=;" in response.headers["Set-Cookie"]
    # Replaying the same callback URL in this browser fails: the cookie is gone.
    assert "different browser" in fragment(callback(client, state))["error"]


# States we signed, with an allowed redirect, but no longer usable: back to the app with a message.
STALE_STATES = ("expired", "unknown role")


def test_bad_state_is_400_json(client, google):
    for name, state in bad_states(client).items():
        if name in STALE_STATES:
            continue
        response = callback(client, state)
        assert response.status_code == 400, name
        assert "expired" in response.get_json()["error"], name
    assert google.codes == []


def test_stale_state_goes_back_to_the_app(client, google):
    states = bad_states(client)
    for name in STALE_STATES:
        result = fragment(callback(client, states[name]))
        assert "ticket" not in result, name
        assert "took too long or was interrupted" in result["error"], name
    # From before the browser check existed (no nonce), e.g. a sign-in that spanned a deploy.
    good = {"purpose": "google_oauth_state", "role": "student", "redirect": APP_URL}
    assert "interrupted" in fragment(callback(client, signed(good)))["error"]
    assert google.codes == []


# ---------- POST /api/auth/google/exchange ----------


def test_exchange_rejects_bad_tickets(client):
    _, user = register_student(client)
    with client.application.app_context():
        session_token = create_token(db.session.get(User, user["id"]))
        state = create_oauth_state("student", APP_URL, "nonce")
    tickets = {
        "expired": signed({"purpose": "sign_in_ticket", "sub": str(user["id"])}, lifetime=timedelta(seconds=-1)),
        "wrong purpose": signed({"purpose": "google_oauth_state", "sub": str(user["id"])}),
        "oauth state": state,
        "session token": session_token,
        "other key": signed({"purpose": "sign_in_ticket", "sub": str(user["id"])}, key="x" * 40),
        "unknown user": signed({"purpose": "sign_in_ticket", "sub": "99999"}),
        "garbage": "nope",
        "missing": None,
        "not text": 42,
    }
    for name, ticket in tickets.items():
        response = exchange(client, ticket)
        assert response.status_code == 401, name
        assert "sign in with Google again" in response.get_json()["error"], name
    assert client.post("/api/auth/google/exchange", data="hello").status_code == 400


def test_tickets_and_states_are_not_session_tokens(client, google):
    ticket = fragment(callback(client, state_for(client)))["ticket"]
    assert client.get("/api/auth/me", headers=auth(ticket)).status_code == 401
    assert client.get("/api/auth/me", headers=auth(state_for(client))).status_code == 401


def test_password_endpoints_are_gone(client):
    assert client.post("/api/auth/register", json={}).status_code == 404
    assert client.post("/api/auth/login", json={}).status_code == 404


# ---------- session tokens and /me ----------


def test_session_token_claims(client):
    token, user = register_student(client)
    claims = jwt.decode(token, TEST_SECRET_KEY, algorithms=["HS256"])
    assert claims["sub"] == str(user["id"]) and claims["role"] == "student" and claims["purpose"] == "session"
    assert claims["exp"] - claims["iat"] == 7 * 24 * 3600


def test_me_requires_valid_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=auth("not-a-jwt")).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Token abc"}).status_code == 401

    _, user = register_student(client)
    past = datetime.now(timezone.utc) - timedelta(days=8)
    expired = jwt.encode(
        {"sub": str(user["id"]), "iat": past, "exp": past + timedelta(days=7)}, TEST_SECRET_KEY, algorithm="HS256"
    )
    response = client.get("/api/auth/me", headers=auth(expired))
    assert response.status_code == 401
    assert "expired" in response.get_json()["error"]

    # Tokens issued before the `purpose` claim existed still work.
    legacy = signed({"sub": str(user["id"]), "role": "student"})
    assert client.get("/api/auth/me", headers=auth(legacy)).status_code == 200


def test_complete_student_and_counselor_shapes(client):
    _, student = register_student(client, phone="+91 98200 12345")
    assert list(student) == USER_KEYS
    assert (student["profile_complete"], student["calendar_connected"], student["counselor"]) == (True, False, None)
    assert student["created_at"].endswith("+05:30")

    _, counselor = register_counselor(client, email="meera@gmail.com", qualifications="M.Phil", experience_years=6)
    assert counselor["profile_complete"] is True and counselor["calendar_connected"] is False
    assert list(counselor["counselor"]) == COUNSELOR_KEYS
    assert counselor["counselor"]["email"] == "meera@gmail.com"
    assert counselor["counselor"]["id"] == counselor["id"]

    _, connected = register_counselor(client, refresh_token="refresh-1")
    assert connected["calendar_connected"] is True


# ---------- PUT /api/auth/me: finishing the profile ----------


def test_student_finishes_profile(client):
    token, user = new_user(client, "student", email="asha@gmail.com")
    assert user["profile_complete"] is False

    response = client.put("/api/auth/me", json={"institution": "IIT Bombay", "email": "x@y.in"}, headers=auth(token))
    assert response.status_code == 200
    user = response.get_json()["user"]
    assert user["profile_complete"] is False  # degree and year still missing
    assert user["email"] == "asha@gmail.com"  # email cannot be changed

    response = client.put("/api/auth/me", json={"degree": "B.Sc Physics", "year": 1}, headers=auth(token))
    user = response.get_json()["user"]
    assert user["profile_complete"] is True
    assert (user["institution"], user["degree"], user["year"]) == ("IIT Bombay", "B.Sc Physics", 1)


def test_counselor_finishes_profile(client):
    token, user = new_user(client, "counselor", email="meera@gmail.com")
    student_token, _ = register_student(client)
    assert (user["profile_complete"], user["counselor"]) == (False, None)

    # Not listed and not bookable until the profile exists.
    assert client.get("/api/counselors", headers=auth(student_token)).get_json() == {"counselors": []}
    assert client.get(f"/api/counselors/{user['id']}", headers=auth(student_token)).status_code == 404
    assert client.get("/api/auth/me", headers=auth(token)).status_code == 200
    assert client.get("/api/appointments", headers=auth(token)).get_json() == {"appointments": []}

    # The first time, every required field must be sent.
    response = client.put("/api/auth/me", json={"bio": "Hello"}, headers=auth(token))
    assert response.status_code == 400

    body = {"type": "external", "bio": "CBT for students", "city": "Pune", "offers_online": True, "phone": "+91 1"}
    response = client.put("/api/auth/me", json=body, headers=auth(token))
    assert response.status_code == 200, response.get_json()
    user = response.get_json()["user"]
    assert user["profile_complete"] is True and user["phone"] == "+91 1"
    assert list(user["counselor"]) == COUNSELOR_KEYS
    assert (user["counselor"]["email"], user["counselor"]["offers_offline"]) == ("meera@gmail.com", False)

    # After that it is a partial update.
    response = client.put("/api/auth/me", json={"city": "Mumbai"}, headers=auth(token))
    assert response.get_json()["user"]["counselor"]["city"] == "Mumbai"
    assert response.get_json()["user"]["counselor"]["bio"] == "CBT for students"
    listed = client.get("/api/counselors", headers=auth(student_token)).get_json()["counselors"]
    assert [c["id"] for c in listed] == [user["id"]]


def _first_profile(**overrides) -> dict:
    body = counselor_body(**overrides)
    for key in ("role", "name", "email"):
        body.pop(key)
    return body


@pytest.mark.parametrize(
    "body",
    [
        _first_profile(type="hospital"),
        _first_profile(type=None),
        _first_profile(bio=""),
        _first_profile(city=None),
        _first_profile(institution=None),  # campus counselor without a campus
        _first_profile(offers_online=False, offers_offline=False),
        _first_profile(offers_online="yes"),
        _first_profile(experience_years=-1),
        _first_profile(experience_years="6"),
        _first_profile(phone=12345),
    ],
)
def test_first_counselor_profile_validation(client, body):
    token, _ = new_user(client, "counselor")
    response = client.put("/api/auth/me", json=body, headers=auth(token))
    assert response.status_code == 400
    assert isinstance(response.get_json()["error"], str)
    assert client.get("/api/auth/me", headers=auth(token)).get_json()["user"]["profile_complete"] is False


def test_update_me_requires_json_object(client):
    token, _ = register_student(client)
    assert client.put("/api/auth/me", data="hello", headers=auth(token)).status_code == 400
    assert client.put("/api/auth/me", json=[1, 2], headers=auth(token)).status_code == 400


def test_update_me_student(client):
    token, _ = register_student(client)
    response = client.put(
        "/api/auth/me",
        json={"name": "Asha R.", "phone": "+91 90000 00000", "institution": "  IIT   Delhi ", "role": "counselor"},
        headers=auth(token),
    )
    assert response.status_code == 200
    user = response.get_json()["user"]
    assert (user["name"], user["phone"], user["institution"], user["role"]) == (
        "Asha R.", "+91 90000 00000", "IIT Delhi", "student",
    )
    assert client.put("/api/auth/me", json={"phone": None}, headers=auth(token)).get_json()["user"]["phone"] is None
    assert client.put("/api/auth/me", json={"name": ""}, headers=auth(token)).status_code == 400
    assert client.put("/api/auth/me", json={"institution": " "}, headers=auth(token)).status_code == 400


def test_update_me_counselor(client):
    token, _ = register_counselor(client)

    response = client.put("/api/auth/me", json={"bio": "New bio", "experience_years": 9}, headers=auth(token))
    assert response.status_code == 200
    counselor = response.get_json()["user"]["counselor"]
    assert counselor["bio"] == "New bio" and counselor["experience_years"] == 9
    assert counselor["city"] == "Mumbai, Maharashtra"  # untouched fields keep their value

    response = client.put("/api/auth/me", json={"type": "external"}, headers=auth(token))
    user = response.get_json()["user"]
    assert user["institution"] is None and user["counselor"]["type"] == "external"

    assert client.put("/api/auth/me", json={"type": "campus"}, headers=auth(token)).status_code == 400
    response = client.put("/api/auth/me", json={"type": "campus", "institution": "IIT Bombay"}, headers=auth(token))
    assert response.get_json()["user"]["counselor"]["institution"] == "IIT Bombay"

    assert client.put("/api/auth/me", json={"offers_online": False, "offers_offline": False}, headers=auth(token)).status_code == 400
    assert client.put("/api/auth/me", json={"city": ""}, headers=auth(token)).status_code == 400


def test_counselor_has_no_degree_or_year(client):
    token, _ = register_counselor(client)
    user = client.put("/api/auth/me", json={"degree": "M.Phil", "year": 3}, headers=auth(token)).get_json()["user"]
    assert user["degree"] is None and user["year"] is None


@pytest.mark.parametrize(
    "body, message",
    [
        ({"degree": None}, "Degree is required"),
        ({"degree": "  "}, "Degree is required"),
        ({"year": None}, "Year of study must be a whole number from 1 to 6"),
        ({"year": 0}, "Year of study must be a whole number from 1 to 6"),
        ({"year": 7}, "Year of study must be a whole number from 1 to 6"),
        ({"year": "2"}, "Year of study must be a whole number from 1 to 6"),
        ({"year": True}, "Year of study must be a whole number from 1 to 6"),
    ],
)
def test_student_degree_and_year_validation(client, body, message):
    token, _ = new_user(client, "student")
    response = client.put("/api/auth/me", json=body, headers=auth(token))
    assert response.status_code == 400
    assert response.get_json() == {"error": message}


def test_student_updates_degree_and_year(client):
    token, _ = register_student(client)
    response = client.put("/api/auth/me", json={"degree": " M.Sc Physics ", "year": 1}, headers=auth(token))
    assert response.status_code == 200
    user = response.get_json()["user"]
    assert (user["degree"], user["year"]) == ("M.Sc Physics", 1)

    # Partial update leaves them alone; invalid values are rejected.
    assert client.put("/api/auth/me", json={"name": "Asha"}, headers=auth(token)).get_json()["user"]["year"] == 1
    assert client.put("/api/auth/me", json={"year": 9}, headers=auth(token)).status_code == 400
    assert client.put("/api/auth/me", json={"degree": ""}, headers=auth(token)).status_code == 400


# ---------- misc ----------


def test_json_errors_for_unknown_routes_and_methods(client):
    response = client.get("/api/nope")
    assert response.status_code == 404
    assert response.get_json() == {"error": "Not found"}
    response = client.delete("/api/health")
    assert response.status_code == 405
    assert response.get_json() == {"error": "Method not allowed"}


def test_health_and_cors(client):
    response = client.get("/api/health", headers={"Origin": "http://localhost:8081"})
    assert response.get_json() == {"ok": True}
    assert response.headers["Access-Control-Allow-Origin"] in ("*", "http://localhost:8081")
