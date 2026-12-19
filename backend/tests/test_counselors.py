import pytest

from tests.conftest import auth, ist_date, new_user, register_counselor, register_student, submit_assessment


@pytest.fixture
def directory(client):
    """Student at IIT Bombay plus four counselors."""
    student_token, _ = register_student(client, institution="IIT Bombay")
    ids = {}
    _, user = register_counselor(client, name="Meera Iyer", institution="  iit   BOMBAY ", city="Mumbai", languages="Marathi")
    ids["iitb"] = user["id"]
    _, user = register_counselor(
        client, name="Rohan Kapoor", institution="Delhi University", city="New Delhi", offers_online=False
    )
    ids["du"] = user["id"]
    _, user = register_counselor(
        client, name="Karthik Rao", type="external", city="Bengaluru", languages="Kannada, Tamil",
        bio="Burnout and 100% practical sessions", offers_offline=False, address=None,
    )
    ids["blr"] = user["id"]
    counselor_token, user = register_counselor(
        client, name="Farah Siddiqui", type="external", city="Pune", languages="Hindi, Urdu",
        bio="Grief and family conflict", offers_online=False,
    )
    ids["pune"] = user["id"]
    return student_token, counselor_token, ids


def listed(client, token, query=""):
    response = client.get(f"/api/counselors{query}", headers=auth(token))
    assert response.status_code == 200, response.get_json()
    return sorted(c["id"] for c in response.get_json()["counselors"])


def test_campus_filter_matches_student_institution(client, directory):
    student, counselor, ids = directory
    # case-insensitive, whitespace-trimmed match on the student's institution
    assert listed(client, student, "?type=campus") == [ids["iitb"]]
    # counselors see every campus counselor
    assert listed(client, counselor, "?type=campus") == sorted([ids["iitb"], ids["du"]])


def test_external_filter(client, directory):
    student, _, ids = directory
    assert listed(client, student, "?type=external") == sorted([ids["blr"], ids["pune"]])


def test_no_type_hides_other_campuses_from_students(client, directory):
    student, counselor, ids = directory
    assert listed(client, student) == sorted([ids["iitb"], ids["blr"], ids["pune"]])
    assert listed(client, counselor) == sorted(ids.values())


def test_mode_filter(client, directory):
    student, counselor, ids = directory
    assert listed(client, student, "?mode=online") == sorted([ids["iitb"], ids["blr"]])
    assert listed(client, student, "?mode=offline") == sorted([ids["iitb"], ids["pune"]])
    assert listed(client, student, "?type=external&mode=offline") == [ids["pune"]]
    assert listed(client, counselor, "?type=campus&mode=offline") == sorted([ids["iitb"], ids["du"]])


def test_search(client, directory):
    student, _, ids = directory
    assert listed(client, student, "?q=karthik") == [ids["blr"]]  # name
    assert listed(client, student, "?q=pune") == [ids["pune"]]  # city
    assert listed(client, student, "?q=TAMIL") == [ids["blr"]]  # languages
    assert listed(client, student, "?q=grief") == [ids["pune"]]  # bio
    assert listed(client, student, "?q=100%25") == [ids["blr"]]  # % is matched literally
    assert listed(client, student, "?q=%25") == [ids["blr"]]
    assert listed(client, student, "?q=nothing-matches") == []


def test_bad_filters_and_auth(client, directory):
    student, _, _ = directory
    assert client.get("/api/counselors?type=hospital", headers=auth(student)).status_code == 400
    assert client.get("/api/counselors?mode=phone", headers=auth(student)).status_code == 400
    assert client.get("/api/counselors").status_code == 401


def test_counselor_detail(client, directory):
    student, _, ids = directory
    response = client.get(f"/api/counselors/{ids['blr']}", headers=auth(student))
    assert response.status_code == 200
    counselor = response.get_json()["counselor"]
    assert counselor["name"] == "Karthik Rao" and counselor["type"] == "external" and counselor["institution"] is None

    _, student_user = register_student(client)
    assert client.get(f"/api/counselors/{student_user['id']}", headers=auth(student)).status_code == 404
    assert client.get("/api/counselors/99999", headers=auth(student)).status_code == 404


def test_booked_slots(client, directory):
    student, _, ids = directory
    submit_assessment(client, student, 12)
    day = ist_date(2)
    for slot in ("15:00", "10:00"):
        response = client.post(
            "/api/appointments",
            json={"counselor_id": ids["iitb"], "mode": "online", "date": day, "time": slot},
            headers=auth(student),
        )
        assert response.status_code == 201, response.get_json()

    response = client.get(f"/api/counselors/{ids['iitb']}/booked?date={day}", headers=auth(student))
    assert response.get_json() == {"date": day, "booked": ["10:00", "15:00"]}

    other_day = client.get(f"/api/counselors/{ids['iitb']}/booked?date={ist_date(3)}", headers=auth(student))
    assert other_day.get_json()["booked"] == []

    assert client.get(f"/api/counselors/{ids['iitb']}/booked", headers=auth(student)).status_code == 400
    assert client.get(f"/api/counselors/{ids['iitb']}/booked?date=22-12-2026", headers=auth(student)).status_code == 400
    assert client.get(f"/api/counselors/{ids['iitb']}/booked?date=2026-02-30", headers=auth(student)).status_code == 400
    assert client.get(f"/api/counselors/99999/booked?date={day}", headers=auth(student)).status_code == 404


def test_counselor_email_and_profileless_counselors_hidden(client, directory):
    student, counselor, ids = directory
    detail = client.get(f"/api/counselors/{ids['pune']}", headers=auth(student)).get_json()["counselor"]
    assert detail["email"].startswith("counselor") and detail["email"].endswith("@example.in")
    assert all("email" in c for c in client.get("/api/counselors", headers=auth(student)).get_json()["counselors"])

    _, bare = new_user(client, "counselor")  # signed in with Google, no profile yet
    assert bare["id"] not in listed(client, student) and bare["id"] not in listed(client, counselor)
    assert client.get(f"/api/counselors/{bare['id']}", headers=auth(student)).status_code == 404
    assert client.get(f"/api/counselors/{bare['id']}/booked?date={ist_date(1)}", headers=auth(student)).status_code == 404

    # A student who has not finished their profile (no institution) only sees external counselors.
    incomplete, _ = new_user(client, "student")
    assert listed(client, incomplete) == sorted([ids["blr"], ids["pune"]])
