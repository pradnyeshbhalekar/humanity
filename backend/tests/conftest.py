"""Tests run against a real Postgres database (not SQLite) so behaviour matches Neon.

Set TEST_DATABASE_URL to an empty, throwaway database. Its public schema is dropped and rebuilt
from the Alembic migrations at the start of the run, and tables are truncated after every test.
Never point it at your Neon database.
"""

import os
from datetime import datetime, timedelta
from itertools import count

import pytest
from cryptography.fernet import Fernet
from flask_migrate import upgrade
from sqlalchemy import text

from app import create_app, google_api
from app.auth import create_token
from app.bhs import FALSE_SCORES
from app.config import normalize_database_url
from app.crypto import encrypt_token
from app.extensions import db
from app.models import IST, CounselorProfile, User
from app.routes.auth import parse_counselor_fields
from app.validation import normalize_institution

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "postgresql://postgres@localhost:54329/humanity_test")
TEST_SECRET_KEY = "test-secret-key-that-is-at-least-32-bytes-long"
APP_URL = "http://localhost:8081/auth"  # an allowed sign-in redirect


@pytest.fixture(scope="session")
def app():
    app = create_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": normalize_database_url(TEST_DATABASE_URL),
            "SECRET_KEY": TEST_SECRET_KEY,
            # Fake Google settings: the suite never talks to Google (see block_google below).
            "GOOGLE_CLIENT_ID": "test-client-id.apps.googleusercontent.com",
            "GOOGLE_CLIENT_SECRET": "test-client-secret",
            "GOOGLE_REDIRECT_URI": "http://localhost:8000/api/auth/google/callback",
            "APP_REDIRECT_PREFIXES": ["http://localhost:8081", "positivecampus://", "exp://"],
            "TOKEN_ENCRYPTION_KEY": Fernet.generate_key().decode(),
        }
    )
    if "neon.tech" in app.config["SQLALCHEMY_DATABASE_URI"]:
        pytest.exit("Refusing to run tests against Neon: they wipe the database.")
    with app.app_context():
        db.session.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"))
        db.session.commit()
        upgrade()  # build the schema from the committed migration
    yield app
    with app.app_context():
        db.engine.dispose()


@pytest.fixture(autouse=True)
def clean_tables(app):
    yield
    with app.app_context():
        db.session.remove()
        db.session.execute(
            text("TRUNCATE appointments, assessments, counselor_profiles, users RESTART IDENTITY CASCADE")
        )
        db.session.commit()


GOOGLE_CALLS = ("exchange_code", "verify_id_token", "create_event", "update_event", "delete_event")


@pytest.fixture(autouse=True)
def block_google(monkeypatch):
    """Any Google call a test did not fake fails the test instead of hitting the network. (Calendar
    sync swallows errors by design, so calls are recorded and checked after the test too.)"""
    unexpected_calls = []

    def stub(name):
        def unexpected(*args, **kwargs):
            unexpected_calls.append(name)
            raise AssertionError(f"unexpected call to google_api.{name}")

        return unexpected

    for name in GOOGLE_CALLS:
        monkeypatch.setattr(google_api, name, stub(name))
    yield
    assert unexpected_calls == [], f"unexpected Google calls: {unexpected_calls}"


@pytest.fixture
def client(app):
    return app.test_client()


# ---------- helpers ----------


def answers_for(score: int) -> list[bool]:
    """20 answers that score exactly `score`: the first `score` items get the point-scoring answer."""
    answers = []
    for number in range(1, 21):
        point_answer = number not in FALSE_SCORES  # TRUE scores a point, except on reversed items
        answers.append(point_answer if number <= score else not point_answer)
    return answers


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def ist_date(days_from_today: int) -> str:
    return (datetime.now(IST).date() + timedelta(days=days_from_today)).isoformat()


_ids = count(1)


def unique_email(prefix: str) -> str:
    return f"{prefix}{next(_ids)}@example.in"


def register(client, body: dict):
    """Create a user with a complete profile straight in the database (sign-in is Google only) and
    return (session token, user dict). Extra keys: `google_sub` (default "google-<email>"; None for an
    account never signed in with Google) and, for counselors, `refresh_token` to connect Calendar."""
    body = dict(body)
    role = body.pop("role")
    refresh_token = body.pop("refresh_token", None)
    email = body.pop("email").strip().lower()
    google_sub = body.pop("google_sub", f"google-{email}")
    with client.application.app_context():
        user = User(role=role, name=body["name"], email=email, phone=body.get("phone"), google_sub=google_sub)
        if role == "student":
            user.institution = normalize_institution(body.get("institution"))
            user.degree = body.get("degree")
            user.study_year = body.get("year")
        else:
            fields = parse_counselor_fields(body)  # same validation and clean-up as PUT /api/auth/me
            user.institution = fields.pop("institution")
            user.counselor_profile = CounselorProfile(**fields)
            if refresh_token:
                user.google_refresh_token = encrypt_token(refresh_token)
        db.session.add(user)
        db.session.commit()
        return create_token(user), user.to_dict()


def student_body(**overrides) -> dict:
    body = {
        "role": "student",
        "name": "Asha Rao",
        "email": unique_email("student"),
        "institution": "IIT Bombay",
        "degree": "B.Tech Computer Science",
        "year": 2,
    }
    body.update(overrides)
    return body


def counselor_body(**overrides) -> dict:
    body = {
        "role": "counselor",
        "name": "Dr. Meera Iyer",
        "email": unique_email("counselor"),
        "type": "campus",
        "institution": "IIT Bombay",
        "bio": "Campus counselor for anxiety and academic stress.",
        "city": "Mumbai, Maharashtra",
        "address": "Student Wellness Centre, Hostel 4",
        "offers_online": True,
        "offers_offline": True,
    }
    body.update(overrides)
    return body


def register_student(client, **overrides):
    return register(client, student_body(**overrides))


def register_counselor(client, **overrides):
    return register(client, counselor_body(**overrides))


def new_user(client, role: str, email: str | None = None, google_sub: str | None = None):
    """A user straight after their first Google sign-in: no profile yet. Returns (token, user dict)."""
    email = email or unique_email(role)
    with client.application.app_context():
        user = User(role=role, name="New Person", email=email, google_sub=google_sub or f"google-{email}")
        db.session.add(user)
        db.session.commit()
        return create_token(user), user.to_dict()


def stored_user(client, user_id: int) -> dict:
    """Raw Google columns of a user, read from the database."""
    with client.application.app_context():
        user = db.session.get(User, user_id)
        return {
            "google_sub": user.google_sub,
            "google_refresh_token": user.google_refresh_token,
            "calendar_refresh_token": user.calendar_refresh_token(),
        }


def submit_assessment(client, token, score):
    response = client.post("/api/assessments", json={"answers": answers_for(score)}, headers=auth(token))
    assert response.status_code == 201, response.get_json()
    return response.get_json()["assessment"]
