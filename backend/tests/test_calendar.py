"""Google Calendar sync (API.md "Google Calendar sync"), with Google faked out."""

import pytest
import requests
from google.auth.exceptions import RefreshError

from app import google_api
from tests.conftest import auth, ist_date, register_counselor, register_student, stored_user, submit_assessment

# The real functions, captured before the autouse block_google fixture replaces them.
REAL_CREATE_EVENT = google_api.create_event
REAL_UPDATE_EVENT = google_api.update_event
REAL_DELETE_EVENT = google_api.delete_event

MEET = "https://meet.google.com/abc-defg-hij"
ADDRESS = "Student Wellness Centre, Hostel 4"


class FakeCalendar:
    """Records calls; events live in a dict. Set `fail` to an exception to make the next calls raise."""

    def __init__(self):
        self.calls = []
        self.events = {}
        self.fail = None

    def _record(self, *call):
        self.calls.append(call)
        if self.fail:
            raise self.fail

    def create_event(self, refresh_token, body):
        self._record("create", refresh_token, body)
        event = {"id": f"event-{len(self.events) + 1}", **body}
        if "conferenceData" in body:
            event["hangoutLink"] = MEET
        self.events[event["id"]] = event
        return event

    def update_event(self, refresh_token, event_id, body):
        self._record("update", refresh_token, event_id, body)
        self.events[event_id].update(body)
        return self.events[event_id]

    def delete_event(self, refresh_token, event_id):
        self._record("delete", refresh_token, event_id)
        self.events.pop(event_id, None)

    def kinds(self):
        return [call[0] for call in self.calls]


@pytest.fixture
def calendar(monkeypatch):
    fake = FakeCalendar()
    for name in ("create_event", "update_event", "delete_event"):
        monkeypatch.setattr(google_api, name, getattr(fake, name))
    return fake


@pytest.fixture
def people(client):
    student_token, student = register_student(client, name="Asha Rao", email="asha@gmail.com")
    counselor_token, counselor = register_counselor(client, refresh_token="counselor-refresh")
    submit_assessment(client, student_token, 12)
    return {"student": student_token, "student_user": student, "counselor": counselor_token, "counselor_id": counselor["id"]}


def book(client, people, counselor_id=None, **overrides):
    body = {"counselor_id": counselor_id or people["counselor_id"], "mode": "online", "date": ist_date(1), "time": "10:00"}
    body.update(overrides)
    return client.post("/api/appointments", json=body, headers=auth(people["student"]))


def booked(client, people, **overrides):
    response = book(client, people, **overrides)
    assert response.status_code == 201, response.get_json()
    return response.get_json()["appointment"]


def patch(client, token, appointment_id, **body):
    response = client.patch(f"/api/appointments/{appointment_id}", json=body, headers=auth(token))
    assert response.status_code == 200, response.get_json()
    return response.get_json()["appointment"]


# ---------- booking ----------


def test_online_booking_creates_event_with_meet(client, people, calendar):
    day = ist_date(1)
    appointment = booked(client, people, date=day, time="10:00", note="Exams are too much")
    assert appointment["in_calendar"] is True
    assert appointment["meeting_link"] == MEET

    assert calendar.kinds() == ["create"]
    _, refresh_token, body = calendar.calls[0]
    assert refresh_token == "counselor-refresh"  # decrypted from the database
    assert body["summary"] == "Positive Campus session (requested)"
    assert body["status"] == "tentative"
    assert body["start"] == {"dateTime": f"{day}T10:00:00+05:30", "timeZone": "Asia/Kolkata"}
    assert body["end"] == {"dateTime": f"{day}T11:00:00+05:30", "timeZone": "Asia/Kolkata"}
    assert body["attendees"] == [{"email": "asha@gmail.com", "displayName": "Asha Rao"}]
    request = body["conferenceData"]["createRequest"]
    assert request["conferenceSolutionKey"] == {"type": "hangoutsMeet"} and len(request["requestId"]) >= 16
    assert "location" not in body
    assert "Exams are too much" in body["description"]
    assert "Booked through Positive Campus." in body["description"]

    # Each booking asks for its own Meet.
    booked(client, people, time="11:00")
    assert calendar.calls[1][2]["conferenceData"]["createRequest"]["requestId"] != request["requestId"]


def test_offline_booking_creates_event_at_counselor_address(client, people, calendar):
    appointment = booked(client, people, mode="offline")
    assert appointment["in_calendar"] is True
    assert appointment["location"] == ADDRESS and appointment["meeting_link"] is None
    body = calendar.calls[0][2]
    assert "conferenceData" not in body
    assert body["location"] == ADDRESS


def test_counselor_without_calendar_gets_no_events(client, people, calendar):
    _, plain = register_counselor(client, type="external")
    appointment = booked(client, people, counselor_id=plain["id"])
    assert appointment["in_calendar"] is False and appointment["meeting_link"] is None
    assert calendar.calls == []


def test_calendar_is_off_without_encryption_key(client, app, people, calendar, monkeypatch):
    monkeypatch.setitem(app.config, "TOKEN_ENCRYPTION_KEY", None)
    assert booked(client, people)["in_calendar"] is False
    assert calendar.calls == []
    me = client.get("/api/auth/me", headers=auth(people["counselor"])).get_json()["user"]
    assert me["calendar_connected"] is False


@pytest.mark.parametrize(
    "error", [google_api.GoogleError("Google Calendar create failed (500)"), requests.ConnectionError("down")]
)
def test_google_failure_never_fails_booking(client, people, calendar, error):
    calendar.fail = error
    appointment = booked(client, people)
    assert appointment["in_calendar"] is False and appointment["meeting_link"] is None
    assert appointment["status"] == "pending"
    # A plain failure does not disconnect the counselor.
    assert stored_user(client, people["counselor_id"])["calendar_refresh_token"] == "counselor-refresh"


def test_revoked_access_disconnects_calendar(client, people, calendar):
    calendar.fail = google_api.CalendarAccessRevoked("invalid_grant")
    appointment = booked(client, people)
    assert appointment["in_calendar"] is False
    assert stored_user(client, people["counselor_id"])["google_refresh_token"] is None
    me = client.get("/api/auth/me", headers=auth(people["counselor"])).get_json()["user"]
    assert me["calendar_connected"] is False

    calendar.fail = None
    booked(client, people, time="11:00")
    assert calendar.kinds() == ["create"]  # nothing after the disconnect


# ---------- PATCH ----------


def test_accept_online_uses_meet_link_and_confirms_event(client, people, calendar):
    appointment = booked(client, people)
    accepted = patch(client, people["counselor"], appointment["id"], action="accept", message="See you!")
    assert accepted["status"] == "accepted" and accepted["meeting_link"] == MEET and accepted["in_calendar"] is True

    kind, refresh_token, event_id, body = calendar.calls[-1]
    assert (kind, refresh_token, event_id) == ("update", "counselor-refresh", "event-1")
    assert body["summary"] == "Positive Campus session" and body["status"] == "confirmed"
    assert "See you!" in body["description"] and MEET in body["description"]
    assert "attendees" not in body and "start" not in body  # a patch only touches what changes


def test_accept_offline_and_update_patch_the_event(client, people, calendar):
    appointment = booked(client, people, mode="offline")
    patch(client, people["counselor"], appointment["id"], action="accept", location="Room 2")
    assert calendar.calls[-1][3]["location"] == "Room 2"

    updated = patch(client, people["counselor"], appointment["id"], action="update", location="Room 5", message="Moved")
    assert updated["location"] == "Room 5"
    kind, _, event_id, body = calendar.calls[-1]
    assert (kind, event_id, body["location"]) == ("update", "event-1", "Room 5")
    assert "Moved" in body["description"]
    assert calendar.kinds() == ["create", "update", "update"]


def test_custom_meeting_link_goes_into_the_event(client, people, calendar):
    appointment = booked(client, people)
    accepted = patch(
        client, people["counselor"], appointment["id"], action="accept", meeting_link="https://zoom.us/j/123"
    )
    assert accepted["meeting_link"] == "https://zoom.us/j/123"
    assert "https://zoom.us/j/123" in calendar.calls[-1][3]["description"]


@pytest.mark.parametrize("actor, action", [("counselor", "decline"), ("student", "cancel")])
def test_decline_and_cancel_delete_the_event(client, people, calendar, actor, action):
    appointment = booked(client, people)
    result = patch(client, people[actor], appointment["id"], action=action)
    assert result["in_calendar"] is False
    assert calendar.calls[-1] == ("delete", "counselor-refresh", "event-1")
    assert calendar.events == {}


def test_cancel_after_accept_deletes_the_event(client, people, calendar):
    appointment = booked(client, people)
    patch(client, people["counselor"], appointment["id"], action="accept")
    assert patch(client, people["student"], appointment["id"], action="cancel")["in_calendar"] is False
    assert calendar.kinds() == ["create", "update", "delete"]


def test_failed_delete_keeps_in_calendar_true(client, people, calendar):
    appointment = booked(client, people)
    calendar.fail = google_api.GoogleError("Google Calendar delete failed (500)")
    result = patch(client, people["student"], appointment["id"], action="cancel")
    assert result["status"] == "cancelled" and result["in_calendar"] is True  # the event is still there


def test_complete_leaves_the_event_alone(client, people, calendar):
    appointment = booked(client, people)
    patch(client, people["counselor"], appointment["id"], action="accept")
    patch(client, people["counselor"], appointment["id"], action="complete")
    assert calendar.kinds() == ["create", "update"]


def test_accept_creates_missing_event(client, people, calendar):
    calendar.fail = google_api.GoogleError("Google Calendar create failed (503)")
    appointment = booked(client, people)  # Google was down at booking
    assert appointment["in_calendar"] is False

    calendar.fail = None
    # No Meet was made, so this online session needs a link from the counselor.
    response = client.patch(
        f"/api/appointments/{appointment['id']}", json={"action": "accept"}, headers=auth(people["counselor"])
    )
    assert response.status_code == 400
    accepted = patch(client, people["counselor"], appointment["id"], action="accept", meeting_link="https://zoom.us/j/1")
    assert accepted["in_calendar"] is True and accepted["meeting_link"] == "https://zoom.us/j/1"
    body = calendar.calls[-1][2]
    assert calendar.calls[-1][0] == "create" and body["status"] == "confirmed"
    assert "conferenceData" not in body  # it already has a link


# ---------- google_api calendar functions (HTTP faked) ----------


class FakeResponse:
    def __init__(self, status_code, payload=None, text=""):
        self.status_code = status_code
        self._payload = payload or {}
        self.text = text

    def json(self):
        return self._payload


class FakeSession:
    """Replaces AuthorizedSession; `reply` is a response or an exception to raise."""

    reply = None
    requests = []
    credentials = None

    def __init__(self, credentials):
        FakeSession.credentials = credentials

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def request(self, method, url, **kwargs):
        FakeSession.requests.append((method, url, kwargs))
        if isinstance(FakeSession.reply, Exception):
            raise FakeSession.reply
        return FakeSession.reply


@pytest.fixture
def http(app, monkeypatch):
    monkeypatch.setattr(google_api, "AuthorizedSession", FakeSession)
    FakeSession.requests = []
    FakeSession.reply = None
    with app.app_context():
        yield FakeSession


def test_create_event_request(http):
    http.reply = FakeResponse(200, {"id": "abc", "hangoutLink": MEET})
    event = REAL_CREATE_EVENT("refresh-1", {"summary": "x"})
    assert event["id"] == "abc"
    method, url, kwargs = http.requests[0]
    assert (method, url) == ("POST", "https://www.googleapis.com/calendar/v3/calendars/primary/events")
    assert kwargs["params"] == {"conferenceDataVersion": 1, "sendUpdates": "all"}
    assert kwargs["json"] == {"summary": "x"}
    credentials = http.credentials
    assert credentials.refresh_token == "refresh-1"
    assert credentials.client_id == "test-client-id.apps.googleusercontent.com"
    assert credentials.token_uri == "https://oauth2.googleapis.com/token"
    assert credentials.scopes == ["https://www.googleapis.com/auth/calendar.events"]


def test_update_and_delete_event_requests(http):
    http.reply = FakeResponse(200, {"id": "a/b"})
    REAL_UPDATE_EVENT("refresh-1", "a/b", {"status": "confirmed"})
    method, url, kwargs = http.requests[0]
    assert (method, url.rsplit("/", 1)[1]) == ("PATCH", "a%2Fb")
    assert kwargs["params"] == {"conferenceDataVersion": 1, "sendUpdates": "all"}

    for status in (204, 404, 410):  # deleted, or already gone
        http.reply = FakeResponse(status)
        REAL_DELETE_EVENT("refresh-1", "evt")
    assert http.requests[-1][0] == "DELETE" and http.requests[-1][2]["params"] == {"sendUpdates": "all"}


@pytest.mark.parametrize(
    "reply",
    [
        RefreshError("invalid_grant: Token has been expired or revoked.", {"error": "invalid_grant"}),
        FakeResponse(401, text="Invalid Credentials"),
        FakeResponse(403, text='{"error": {"errors": [{"reason": "insufficientPermissions"}]}}'),
    ],
)
def test_revoked_access_is_detected(http, reply):
    http.reply = reply
    with pytest.raises(google_api.CalendarAccessRevoked):
        REAL_CREATE_EVENT("refresh-1", {})


@pytest.mark.parametrize(
    "reply",
    [
        FakeResponse(500, text="backend error"),
        FakeResponse(403, text="rateLimitExceeded"),
        RefreshError("temporarily_unavailable"),
        requests.ConnectionError("no network"),
    ],
)
def test_other_failures_are_google_errors(http, reply):
    http.reply = reply
    with pytest.raises(google_api.GoogleError) as info:
        REAL_DELETE_EVENT("refresh-1", "evt")
    assert not isinstance(info.value, google_api.CalendarAccessRevoked)


def test_meet_link_from_entry_points():
    event = {"conferenceData": {"entryPoints": [{"entryPointType": "phone", "uri": "tel:+1"},
                                                {"entryPointType": "video", "uri": MEET}]}}
    assert google_api.meet_link(event) == MEET
    assert google_api.meet_link({"hangoutLink": "https://meet.google.com/x"}) == "https://meet.google.com/x"
    assert google_api.meet_link({}) is None
