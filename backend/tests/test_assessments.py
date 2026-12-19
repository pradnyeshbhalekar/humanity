from sqlalchemy import func, select

from app.extensions import db
from app.models import Assessment
from tests.conftest import answers_for, auth, register_counselor, register_student, submit_assessment

ASSESSMENT_KEYS = ["id", "score", "severity", "label", "can_book", "answers", "created_at"]


def assessment_count(app):
    with app.app_context():
        return db.session.scalar(select(func.count()).select_from(Assessment))


def test_questions_are_public(client):
    response = client.get("/api/assessments/questions")
    assert response.status_code == 200
    data = response.get_json()
    assert data["instructions"].startswith("Please answer each statement by selecting TRUE or FALSE")
    assert [q["number"] for q in data["questions"]] == list(range(1, 21))
    assert data["questions"][6] == {"number": 7, "text": "My future seems dark to me"}


def test_anonymous_assessment_is_scored_not_stored(app, client):
    response = client.post("/api/assessments", json={"answers": answers_for(11)})
    assert response.status_code == 201
    assessment = response.get_json()["assessment"]
    assert list(assessment) == ASSESSMENT_KEYS
    assert assessment["id"] is None
    assert (assessment["score"], assessment["severity"], assessment["label"]) == (11, "moderate", "Moderate")
    assert assessment["can_book"] is True
    assert assessment["answers"] == answers_for(11)
    assert assessment["created_at"].endswith("+05:30")
    assert assessment_count(app) == 0

    mild = client.post("/api/assessments", json={"answers": answers_for(5)}).get_json()["assessment"]
    assert (mild["severity"], mild["can_book"]) == ("mild", False)


def test_student_assessment_is_stored(app, client):
    token, _ = register_student(client)
    first = submit_assessment(client, token, 2)
    second = submit_assessment(client, token, 16)
    assert isinstance(first["id"], int) and second["id"] > first["id"]
    assert (second["severity"], second["label"], second["can_book"]) == ("severe", "Severe", True)
    assert assessment_count(app) == 2

    response = client.get("/api/assessments/mine", headers=auth(token))
    assert response.status_code == 200
    assert [a["id"] for a in response.get_json()["assessments"]] == [second["id"], first["id"]]

    other_token, _ = register_student(client)
    assert client.get("/api/assessments/mine", headers=auth(other_token)).get_json() == {"assessments": []}


def test_counselor_cannot_submit_or_list(client):
    token, _ = register_counselor(client)
    assert client.post("/api/assessments", json={"answers": answers_for(10)}, headers=auth(token)).status_code == 403
    assert client.get("/api/assessments/mine", headers=auth(token)).status_code == 403
    assert client.get("/api/assessments/mine").status_code == 401


def test_invalid_answers_are_400(client):
    for body in ({}, {"answers": [True] * 19}, {"answers": [1] * 20}, {"answers": "TTTT"}):
        response = client.post("/api/assessments", json=body)
        assert response.status_code == 400
        assert "error" in response.get_json()


def test_invalid_token_is_401_not_anonymous(app, client):
    response = client.post("/api/assessments", json={"answers": answers_for(10)}, headers=auth("garbage"))
    assert response.status_code == 401
    assert assessment_count(app) == 0
