from datetime import datetime, timedelta, timezone

import jwt
import pytest

from tests.conftest import auth, counselor_body, register, register_counselor, register_student, student_body

USER_KEYS = [
    "id", "role", "name", "email", "phone", "institution", "degree", "year", "created_at", "counselor",
]
COUNSELOR_KEYS = [
    "id", "name", "type", "institution", "bio", "qualifications", "experience_years",
    "languages", "city", "address", "offers_online", "offers_offline",
]


def test_register_student(client):
    token, user = register_student(client, email="  Asha@Example.IN ", phone="+91 98200 12345")
    assert token
    assert list(user) == USER_KEYS
    assert user["role"] == "student"
    assert user["email"] == "asha@example.in"
    assert user["institution"] == "IIT Bombay"
    assert (user["degree"], user["year"]) == ("B.Tech Computer Science", 2)
    assert user["phone"] == "+91 98200 12345"
    assert user["counselor"] is None
    assert user["created_at"].endswith("+05:30")

    claims = jwt.decode(token, "test-secret-key-that-is-at-least-32-bytes-long", algorithms=["HS256"])
    assert claims["sub"] == str(user["id"]) and claims["role"] == "student"
    assert claims["exp"] - claims["iat"] == 7 * 24 * 3600


def test_register_campus_counselor(client):
    _, user = register_counselor(client, qualifications="M.Phil", experience_years=6, languages="English, Hindi")
    assert user["role"] == "counselor"
    assert user["institution"] == "IIT Bombay"
    counselor = user["counselor"]
    assert list(counselor) == COUNSELOR_KEYS
    assert counselor["id"] == user["id"]
    assert counselor["type"] == "campus"
    assert counselor["institution"] == "IIT Bombay"
    assert counselor["experience_years"] == 6
    assert counselor["offers_online"] is True and counselor["offers_offline"] is True


def test_register_external_counselor_drops_institution(client):
    _, user = register_counselor(client, type="external", institution="Ignored College", offers_offline=False)
    assert user["institution"] is None
    assert user["counselor"]["institution"] is None
    assert user["counselor"]["offers_offline"] is False


def test_login_and_me_for_both_roles(client):
    for body in (student_body(), counselor_body()):
        register(client, body)
        response = client.post("/api/auth/login", json={"email": body["email"].upper(), "password": "password123"})
        assert response.status_code == 200
        data = response.get_json()
        assert data["user"]["role"] == body["role"]

        me = client.get("/api/auth/me", headers=auth(data["token"]))
        assert me.status_code == 200
        assert me.get_json() == {"user": data["user"]}


def test_login_bad_credentials(client):
    body = student_body()
    register(client, body)
    assert client.post("/api/auth/login", json={"email": body["email"], "password": "wrong-pass"}).status_code == 401
    response = client.post("/api/auth/login", json={"email": "nobody@example.in", "password": "password123"})
    assert response.status_code == 401
    assert response.get_json() == {"error": "Invalid email or password"}
    assert client.post("/api/auth/login", json={"email": body["email"]}).status_code == 400


def test_me_requires_valid_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=auth("not-a-jwt")).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Token abc"}).status_code == 401

    _, user = register_student(client)
    past = datetime.now(timezone.utc) - timedelta(days=8)
    expired = jwt.encode(
        {"sub": str(user["id"]), "iat": past, "exp": past + timedelta(days=7)},
        "test-secret-key-that-is-at-least-32-bytes-long",
        algorithm="HS256",
    )
    response = client.get("/api/auth/me", headers=auth(expired))
    assert response.status_code == 401
    assert "expired" in response.get_json()["error"]


def test_duplicate_email_is_409(client):
    body = student_body(email="dup@example.in")
    register(client, body)
    again = counselor_body(email=" DUP@example.in ")
    response = client.post("/api/auth/register", json=again)
    assert response.status_code == 409
    assert "error" in response.get_json()


@pytest.mark.parametrize(
    "body",
    [
        student_body(role="admin"),
        student_body(name="  "),
        student_body(email="not-an-email"),
        student_body(password="short"),
        student_body(institution=""),
        student_body(phone=12345),
        counselor_body(type="hospital"),
        counselor_body(bio=""),
        counselor_body(city=None),
        counselor_body(institution=None),  # campus counselor without a campus
        counselor_body(offers_online=False, offers_offline=False),
        counselor_body(offers_online="yes"),
        counselor_body(experience_years=-1),
        counselor_body(experience_years="6"),
    ],
)
def test_register_validation(client, body):
    response = client.post("/api/auth/register", json=body)
    assert response.status_code == 400
    assert isinstance(response.get_json()["error"], str)


def test_register_requires_json_object(client):
    assert client.post("/api/auth/register", data="hello").status_code == 400
    assert client.post("/api/auth/register", json=[1, 2]).status_code == 400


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


@pytest.mark.parametrize(
    "overrides, message",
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
def test_register_student_requires_degree_and_year(client, overrides, message):
    response = client.post("/api/auth/register", json=student_body(**overrides))
    assert response.status_code == 400
    assert response.get_json() == {"error": message}


def test_counselor_has_no_degree_or_year(client):
    _, user = register_counselor(client, degree="M.Phil", year=3)
    assert user["degree"] is None and user["year"] is None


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
