"""Tests run against a real Postgres database (not SQLite) so behaviour matches Neon.

Set TEST_DATABASE_URL to an empty, throwaway database. Its public schema is dropped and rebuilt
from the Alembic migrations at the start of the run, and tables are truncated after every test.
Never point it at your Neon database.
"""

import os
from datetime import datetime, timedelta
from itertools import count

import pytest
from flask_migrate import upgrade
from sqlalchemy import text

from app import create_app
from app.bhs import FALSE_SCORES
from app.config import normalize_database_url
from app.extensions import db
from app.models import IST

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "postgresql://postgres@localhost:54329/humanity_test")


@pytest.fixture(scope="session")
def app():
    app = create_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": normalize_database_url(TEST_DATABASE_URL),
            "SECRET_KEY": "test-secret-key-that-is-at-least-32-bytes-long",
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
    response = client.post("/api/auth/register", json=body)
    assert response.status_code == 201, response.get_json()
    data = response.get_json()
    return data["token"], data["user"]


def student_body(**overrides) -> dict:
    body = {
        "role": "student",
        "name": "Asha Rao",
        "email": unique_email("student"),
        "password": "password123",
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
        "password": "password123",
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


def submit_assessment(client, token, score):
    response = client.post("/api/assessments", json={"answers": answers_for(score)}, headers=auth(token))
    assert response.status_code == 201, response.get_json()
    return response.get_json()["assessment"]
