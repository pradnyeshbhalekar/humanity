import pytest

from app.routes import appointments as appointments_module
from tests.conftest import auth, ist_date, new_user, register_counselor, register_student, submit_assessment

APPOINTMENT_KEYS = [
    "id", "status", "mode", "date", "time", "scheduled_at", "note", "counselor_message",
    "meeting_link", "location", "in_calendar", "created_at", "updated_at", "counselor", "student", "assessment",
]


@pytest.fixture
def people(client):
    student_token, student = register_student(client, phone="+91 98200 12345")
    counselor_token, counselor = register_counselor(client)  # online + offline, has an address
    return {
        "student": student_token,
        "student_user": student,
        "counselor": counselor_token,
        "counselor_id": counselor["id"],
    }


def book(client, token, counselor_id, **overrides):
    body = {"counselor_id": counselor_id, "mode": "online", "date": ist_date(1), "time": "10:00"}
    body.update(overrides)
    return client.post("/api/appointments", json=body, headers=auth(token))


def patch(client, token, appointment_id, **body):
    return client.patch(f"/api/appointments/{appointment_id}", json=body, headers=auth(token))


def booked(client, people, **overrides):
    submit_assessment(client, people["student"], 12)
    response = book(client, people["student"], people["counselor_id"], **overrides)
    assert response.status_code == 201, response.get_json()
    return response.get_json()["appointment"]


# ---------- booking ----------


def test_gate_requires_moderate_or_severe_latest_assessment(client, people):
    student, counselor_id = people["student"], people["counselor_id"]
    assert book(client, student, counselor_id).status_code == 403  # no assessment yet

    submit_assessment(client, student, 8)  # mild
    response = book(client, student, counselor_id)
    assert response.status_code == 403
    assert "moderate or severe" in response.get_json()["error"]

    submit_assessment(client, student, 9)  # moderate
    assert book(client, student, counselor_id).status_code == 201

    submit_assessment(client, student, 3)  # latest is minimal again
    assert book(client, student, counselor_id, time="11:00").status_code == 403


def test_booking_response_shape(client, people):
    submit_assessment(client, people["student"], 18)
    latest = submit_assessment(client, people["student"], 12)
    day = ist_date(1)
    response = book(client, people["student"], people["counselor_id"], date=day, time="09:00", note="  Need to talk ")
    assert response.status_code == 201
    appointment = response.get_json()["appointment"]
    assert list(appointment) == APPOINTMENT_KEYS
    assert appointment["status"] == "pending"
    assert (appointment["date"], appointment["time"]) == (day, "09:00")
    assert appointment["scheduled_at"] == f"{day}T09:00:00+05:30"
    assert appointment["note"] == "Need to talk"
    assert appointment["counselor_message"] is None and appointment["meeting_link"] is None
    assert appointment["location"] is None  # online
    assert appointment["in_calendar"] is False  # this counselor has not connected Google Calendar
    assert appointment["assessment"]["id"] == latest["id"]  # the latest one is attached
    assert appointment["counselor"]["id"] == people["counselor_id"]
    assert appointment["student"] == {
        key: people["student_user"][key] for key in ("id", "name", "email", "phone", "institution", "degree", "year")
    }
    assert appointment["created_at"].endswith("+05:30") and appointment["updated_at"].endswith("+05:30")


def test_offline_booking_defaults_location_to_counselor_address(client, people):
    appointment = booked(client, people, mode="offline")
    assert appointment["location"] == "Student Wellness Centre, Hostel 4"


def test_student_must_finish_profile_before_booking(client, people):
    token, _ = new_user(client, "student")
    submit_assessment(client, token, 15)
    response = book(client, token, people["counselor_id"])
    assert response.status_code == 403
    assert response.get_json() == {"error": "Finish your profile first"}

    # A counselor who has not set up a profile cannot be booked.
    _, bare_counselor = new_user(client, "counselor")
    submit_assessment(client, people["student"], 15)
    assert book(client, people["student"], bare_counselor["id"]).status_code == 404


def test_double_booking_is_409_until_slot_frees(client, people):
    first = booked(client, people)

    other_token, _ = register_student(client)
    submit_assessment(client, other_token, 15)
    response = book(client, other_token, people["counselor_id"])
    assert response.status_code == 409
    assert "error" in response.get_json()

    # another counselor at the same time is fine
    _, second_counselor = register_counselor(client, type="external", city="Pune")
    assert book(client, other_token, second_counselor["id"]).status_code == 201

    # once cancelled, the slot can be booked again
    assert patch(client, people["student"], first["id"], action="cancel").status_code == 200
    assert book(client, other_token, people["counselor_id"]).status_code == 201


def test_race_is_caught_by_unique_index(client, people, monkeypatch):
    booked(client, people)
    other_token, _ = register_student(client)
    submit_assessment(client, other_token, 15)
    monkeypatch.setattr(appointments_module, "_slot_taken", lambda *args: False)  # skip the pre-check
    response = book(client, other_token, people["counselor_id"])
    assert response.status_code == 409


@pytest.mark.parametrize(
    "overrides",
    [
        {"date": ist_date(-1)},  # past slot
        {"mode": "video"},
        {"mode": None},
        {"time": "09:30"},
        {"time": "18:00"},
        {"time": "08:00"},
        {"date": "2026/12/22"},
        {"date": None},
        {"counselor_id": None},
        {"counselor_id": True},
        {"note": 42},
    ],
)
def test_booking_validation(client, people, overrides):
    submit_assessment(client, people["student"], 12)
    body = {"counselor_id": people["counselor_id"], "mode": "online", "date": ist_date(1), "time": "10:00"}
    body.update(overrides)
    response = client.post("/api/appointments", json=body, headers=auth(people["student"]))
    assert response.status_code == 400, response.get_json()


def test_mode_must_be_offered(client, people):
    submit_assessment(client, people["student"], 12)
    _, online_only = register_counselor(client, type="external", offers_offline=False)
    response = book(client, people["student"], online_only["id"], mode="offline")
    assert response.status_code == 400
    assert "offline" in response.get_json()["error"]
    assert book(client, people["student"], online_only["id"], mode="online").status_code == 201


def test_booking_unknown_counselor_and_wrong_role(client, people):
    submit_assessment(client, people["student"], 12)
    assert book(client, people["student"], 99999).status_code == 404
    assert book(client, people["student"], people["student_user"]["id"]).status_code == 404
    assert book(client, people["counselor"], people["counselor_id"]).status_code == 403


# ---------- listing / detail ----------


def test_list_and_detail(client, people):
    late = booked(client, people, date=ist_date(2), time="09:00")
    early = book(client, people["student"], people["counselor_id"], date=ist_date(1), time="17:00").get_json()["appointment"]

    for token in (people["student"], people["counselor"]):
        response = client.get("/api/appointments", headers=auth(token))
        assert [a["id"] for a in response.get_json()["appointments"]] == [early["id"], late["id"]]
        assert client.get(f"/api/appointments/{late['id']}", headers=auth(token)).status_code == 200

    stranger, _ = register_student(client)
    other_counselor, _ = register_counselor(client)
    assert client.get("/api/appointments", headers=auth(stranger)).get_json() == {"appointments": []}
    assert client.get(f"/api/appointments/{late['id']}", headers=auth(stranger)).status_code == 404
    assert client.get(f"/api/appointments/{late['id']}", headers=auth(other_counselor)).status_code == 404
    assert client.get("/api/appointments/99999", headers=auth(people["student"])).status_code == 404


# ---------- PATCH transitions ----------


def test_accept_online_needs_meeting_link(client, people):
    appointment = booked(client, people)
    response = patch(client, people["counselor"], appointment["id"], action="accept")
    assert response.status_code == 400
    response = patch(
        client, people["counselor"], appointment["id"],
        action="accept", meeting_link="https://meet.google.com/abc-defg-hij", message="See you then",
    )
    assert response.status_code == 200
    updated = response.get_json()["appointment"]
    assert updated["status"] == "accepted"
    assert updated["meeting_link"] == "https://meet.google.com/abc-defg-hij"
    assert updated["counselor_message"] == "See you then"
    # accepting twice is an invalid transition
    assert patch(client, people["counselor"], appointment["id"], action="accept", meeting_link="x").status_code == 400


def test_accept_offline_defaults_to_address(client, people):
    appointment = booked(client, people, mode="offline")
    response = patch(client, people["counselor"], appointment["id"], action="accept")
    assert response.status_code == 200
    assert response.get_json()["appointment"]["location"] == "Student Wellness Centre, Hostel 4"

    second = book(client, people["student"], people["counselor_id"], mode="offline", time="11:00").get_json()["appointment"]
    response = patch(client, people["counselor"], second["id"], action="accept", location="Room 2")
    assert response.get_json()["appointment"]["location"] == "Room 2"


def test_accept_offline_without_any_location_is_400(client, people):
    submit_assessment(client, people["student"], 12)
    counselor_token, counselor = register_counselor(client, address=None)
    appointment = book(client, people["student"], counselor["id"], mode="offline").get_json()["appointment"]
    assert patch(client, counselor_token, appointment["id"], action="accept").status_code == 400
    assert patch(client, counselor_token, appointment["id"], action="accept", location="  ").status_code == 400


def test_decline(client, people):
    appointment = booked(client, people)
    response = patch(client, people["counselor"], appointment["id"], action="decline", message="Fully booked")
    assert response.status_code == 200
    declined = response.get_json()["appointment"]
    assert (declined["status"], declined["counselor_message"]) == ("declined", "Fully booked")
    assert patch(client, people["counselor"], appointment["id"], action="decline").status_code == 400
    assert patch(client, people["student"], appointment["id"], action="cancel").status_code == 400


def test_update_accepted(client, people):
    appointment = booked(client, people)
    assert patch(client, people["counselor"], appointment["id"], action="update", message="hi").status_code == 400  # pending
    patch(client, people["counselor"], appointment["id"], action="accept", meeting_link="https://meet.example/1")

    response = patch(
        client, people["counselor"], appointment["id"],
        action="update", meeting_link="https://meet.example/2", message="New link",
    )
    assert response.status_code == 200
    updated = response.get_json()["appointment"]
    assert (updated["meeting_link"], updated["counselor_message"], updated["status"]) == (
        "https://meet.example/2", "New link", "accepted",
    )
    assert patch(client, people["counselor"], appointment["id"], action="update").status_code == 400  # nothing to update
    assert patch(client, people["counselor"], appointment["id"], action="update", meeting_link="").status_code == 400


def test_complete(client, people):
    appointment = booked(client, people)
    assert patch(client, people["counselor"], appointment["id"], action="complete").status_code == 400  # pending
    patch(client, people["counselor"], appointment["id"], action="accept", meeting_link="https://meet.example/1")
    response = patch(client, people["counselor"], appointment["id"], action="complete")
    assert response.status_code == 200
    assert response.get_json()["appointment"]["status"] == "completed"
    assert patch(client, people["student"], appointment["id"], action="cancel").status_code == 400


def test_cancel_pending_and_accepted(client, people):
    pending = booked(client, people)
    response = patch(client, people["student"], pending["id"], action="cancel")
    assert response.status_code == 200
    assert response.get_json()["appointment"]["status"] == "cancelled"
    assert patch(client, people["student"], pending["id"], action="cancel").status_code == 400

    accepted = book(client, people["student"], people["counselor_id"], time="12:00").get_json()["appointment"]
    patch(client, people["counselor"], accepted["id"], action="accept", meeting_link="https://meet.example/1")
    assert patch(client, people["student"], accepted["id"], action="cancel").get_json()["appointment"]["status"] == "cancelled"


def test_forbidden_actions_per_role(client, people):
    appointment = booked(client, people)
    for action in ("accept", "decline", "update", "complete"):
        response = patch(client, people["student"], appointment["id"], action=action, meeting_link="https://x.y")
        assert response.status_code == 403, action
    assert patch(client, people["counselor"], appointment["id"], action="cancel").status_code == 403
    assert patch(client, people["counselor"], appointment["id"], action="reschedule").status_code == 400

    other_counselor, _ = register_counselor(client)
    assert patch(client, other_counselor, appointment["id"], action="decline").status_code == 404
    assert client.patch(f"/api/appointments/{appointment['id']}", json={"action": "cancel"}).status_code == 401
