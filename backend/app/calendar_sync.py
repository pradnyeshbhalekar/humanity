"""Mirror appointments into the counselor's Google Calendar (see API.md "Google Calendar sync").

`sync(appointment)` is called after the appointment change is committed: the database, not Google,
decides who gets a slot. It never raises; a Google failure is logged and the appointment simply
stays out of the calendar (`in_calendar: false`).
"""

import uuid
from datetime import timedelta

from flask import current_app
from sqlalchemy import update

from . import google_api
from .extensions import db
from .models import IST, Appointment, User

TITLE_REQUESTED = "Positive Campus session (requested)"
TITLE_CONFIRMED = "Positive Campus session"
SESSION_LENGTH = timedelta(hours=1)
TIME_ZONE = "Asia/Kolkata"


def _description(appointment: Appointment) -> str:
    student, counselor = appointment.student, appointment.counselor
    parts = [
        f"Counseling session with {student.name} ({student.email})."
        if appointment.mode == "online"
        else f"In-person counseling session with {student.name} ({student.email})."
    ]
    if appointment.note:
        parts.append(f"Note from {student.name}:\n{appointment.note}")
    if appointment.counselor_message:
        parts.append(f"Message from {counselor.name}:\n{appointment.counselor_message}")
    if appointment.meeting_link:
        parts.append(f"Meeting link: {appointment.meeting_link}")
    parts.append("Booked through Positive Campus.")
    return "\n\n".join(parts)


def _details(appointment: Appointment) -> dict:
    """Fields that change over an appointment's life (sent on create and on every update)."""
    accepted = appointment.status == "accepted"
    body = {
        "summary": TITLE_CONFIRMED if accepted else TITLE_REQUESTED,
        "status": "confirmed" if accepted else "tentative",
        "description": _description(appointment),
    }
    if appointment.mode == "offline" and appointment.location:
        body["location"] = appointment.location
    return body


def event_body(appointment: Appointment) -> dict:
    """Full body for a new event."""
    start = appointment.scheduled_at.astimezone(IST)
    body = {
        **_details(appointment),
        "start": {"dateTime": start.isoformat(), "timeZone": TIME_ZONE},
        "end": {"dateTime": (start + SESSION_LENGTH).isoformat(), "timeZone": TIME_ZONE},
        "attendees": [{"email": appointment.student.email, "displayName": appointment.student.name}],
        # Counseling details stay hidden from anyone the counselor shares their calendar with.
        "visibility": "private",
    }
    if appointment.mode == "online" and not appointment.meeting_link:
        body["conferenceData"] = {
            "createRequest": {"requestId": uuid.uuid4().hex, "conferenceSolutionKey": {"type": "hangoutsMeet"}}
        }
    return body


def _push(appointment: Appointment, refresh_token: str) -> bool:
    """Make one Google call for the appointment's state. Returns True if the appointment changed."""
    if appointment.status in ("declined", "cancelled"):
        if not appointment.google_event_id:
            return False
        google_api.delete_event(refresh_token, appointment.google_event_id)
        appointment.google_event_id = None
        return True

    if appointment.status not in ("pending", "accepted"):  # completed: the event stays as it is
        return False

    if appointment.google_event_id:
        google_api.update_event(refresh_token, appointment.google_event_id, _details(appointment))
        return False

    # No event yet: at booking, or the calendar was connected (or Google was down) after booking.
    event = google_api.create_event(refresh_token, event_body(appointment))
    appointment.google_event_id = event["id"]
    if appointment.mode == "online" and not appointment.meeting_link:
        appointment.meeting_link = google_api.meet_link(event)
    return True


def sync(appointment: Appointment) -> None:
    counselor: User = appointment.counselor
    if not google_api.is_configured():
        return
    refresh_token = counselor.calendar_refresh_token()
    if refresh_token is None:
        return

    appointment_id, counselor_id = appointment.id, counselor.id
    try:
        if _push(appointment, refresh_token):
            db.session.commit()
    except google_api.CalendarAccessRevoked as exc:
        db.session.rollback()
        current_app.logger.warning(
            "Google Calendar access for counselor %s is gone (%s); disconnecting their calendar.", counselor_id, exc
        )
        _disconnect(counselor_id)
    except Exception as exc:  # noqa: BLE001  (Google trouble must never fail the request)
        db.session.rollback()
        current_app.logger.warning("Google Calendar sync failed for appointment %s: %s", appointment_id, exc)


def _disconnect(counselor_id: int) -> None:
    """Forget a refresh token Google no longer accepts, so `calendar_connected` turns false."""
    try:
        db.session.execute(update(User).where(User.id == counselor_id).values(google_refresh_token=None))
        db.session.commit()
    except Exception as exc:  # noqa: BLE001
        db.session.rollback()
        current_app.logger.warning("Could not disconnect counselor %s's calendar: %s", counselor_id, exc)
