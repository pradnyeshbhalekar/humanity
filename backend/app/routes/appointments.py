from datetime import datetime, time

from flask import Blueprint, g
from psycopg import errors as pg_errors
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError

from .. import bhs, calendar_sync
from ..auth import login_required, role_required
from ..errors import ApiError
from ..extensions import db
from ..models import ACTIVE_SLOT_INDEX, ACTIVE_STATUSES, IST, MODES, Appointment, Assessment, User, utcnow
from ..validation import json_body, optional_str, parse_date
from .counselors import get_counselor_or_404

bp = Blueprint("appointments", __name__, url_prefix="/api/appointments")

# Hourly booking slots in IST: 09:00 .. 17:00 (9 slots).
SLOTS = tuple(f"{hour:02d}:00" for hour in range(9, 18))

COUNSELOR_ACTIONS = ("accept", "decline", "update", "complete")
STUDENT_ACTIONS = ("cancel",)
ACTIONS = COUNSELOR_ACTIONS + STUDENT_ACTIONS

SLOT_TAKEN = "That slot is already booked. Please pick another time."


def _counselor_id(value) -> int:
    if type(value) is int:
        return value
    if isinstance(value, str) and value.strip().isdigit():
        return int(value.strip())
    raise ApiError(400, "counselor_id is required")


def _latest_assessment(student_id: int) -> Assessment | None:
    return db.session.execute(
        select(Assessment)
        .where(Assessment.student_id == student_id)
        .order_by(Assessment.created_at.desc(), Assessment.id.desc())
        .limit(1)
    ).scalar_one_or_none()


def _slot_taken(counselor_id: int, scheduled_at: datetime) -> bool:
    return (
        db.session.execute(
            select(Appointment.id).where(
                Appointment.counselor_id == counselor_id,
                Appointment.scheduled_at == scheduled_at,
                Appointment.status.in_(ACTIVE_STATUSES),
            )
        ).first()
        is not None
    )


@bp.post("")
@role_required("student")
def create_appointment():
    student: User = g.user
    if not student.profile_complete:
        raise ApiError(403, "Finish your profile first")
    assessment = _latest_assessment(student.id)
    if assessment is None or assessment.severity not in bhs.BOOKABLE_SEVERITIES:
        raise ApiError(403, "Booking is available when your latest assessment result is moderate or severe")

    data = json_body()
    counselor_id = _counselor_id(data.get("counselor_id"))
    mode = data.get("mode")
    if mode not in MODES:
        raise ApiError(400, "mode must be 'online' or 'offline'")
    day = parse_date(data.get("date"))
    slot = data.get("time")
    if slot not in SLOTS:
        raise ApiError(400, "time must be an hourly slot from 09:00 to 17:00")
    note = optional_str(data, "note", "Note", 1000)

    counselor = get_counselor_or_404(counselor_id)
    profile = counselor.counselor_profile
    if (mode == "online" and not profile.offers_online) or (mode == "offline" and not profile.offers_offline):
        raise ApiError(400, f"This counselor does not offer {mode} sessions")

    hour, minute = map(int, slot.split(":"))
    scheduled_at = datetime.combine(day, time(hour, minute), tzinfo=IST)
    if scheduled_at <= utcnow():
        raise ApiError(400, "That time slot is in the past")
    if _slot_taken(counselor.id, scheduled_at):
        raise ApiError(409, SLOT_TAKEN)

    appointment = Appointment(
        student_id=student.id,
        counselor_id=counselor.id,
        assessment_id=assessment.id,
        status="pending",
        mode=mode,
        scheduled_at=scheduled_at,
        note=note,
        location=profile.address if mode == "offline" else None,
    )
    db.session.add(appointment)
    try:
        db.session.commit()
    except IntegrityError as exc:
        # Two students raced for the same slot; the partial unique index let only one through.
        db.session.rollback()
        diag = getattr(exc.orig, "diag", None)
        if isinstance(exc.orig, pg_errors.UniqueViolation) and getattr(diag, "constraint_name", None) == ACTIVE_SLOT_INDEX:
            raise ApiError(409, SLOT_TAKEN)
        raise
    # The slot is ours now; mirror it into the counselor's Google Calendar (never fails the request).
    calendar_sync.sync(appointment)
    return {"appointment": appointment.to_dict()}, 201


@bp.get("")
@login_required
def list_appointments():
    user: User = g.user
    owner = Appointment.student_id if user.role == "student" else Appointment.counselor_id
    rows = db.session.execute(
        select(Appointment).where(owner == user.id).order_by(Appointment.scheduled_at, Appointment.id)
    ).scalars()
    return {"appointments": [appointment.to_dict() for appointment in rows]}


def _find_own_appointment(appointment_id: int, user: User, for_update: bool = False) -> Appointment:
    stmt = select(Appointment).where(
        Appointment.id == appointment_id,
        or_(Appointment.student_id == user.id, Appointment.counselor_id == user.id),
    )
    if for_update:
        stmt = stmt.with_for_update(of=Appointment)
    appointment = db.session.execute(stmt).scalar_one_or_none()
    if appointment is None:
        raise ApiError(404, "Appointment not found")
    return appointment


@bp.get("/<int:appointment_id>")
@login_required
def get_appointment(appointment_id: int):
    return {"appointment": _find_own_appointment(appointment_id, g.user).to_dict()}


def _require_status(appointment: Appointment, allowed: tuple, verb: str):
    if appointment.status not in allowed:
        wanted = " or ".join(allowed)
        raise ApiError(400, f"Only {wanted} appointments can be {verb} (this one is {appointment.status})")


@bp.patch("/<int:appointment_id>")
@login_required
def update_appointment(appointment_id: int):
    user: User = g.user
    data = json_body()
    action = data.get("action")
    if action not in ACTIONS:
        raise ApiError(400, f"action must be one of: {', '.join(ACTIONS)}")
    if action in COUNSELOR_ACTIONS and user.role != "counselor":
        raise ApiError(403, f"Only the counselor can {action} an appointment")
    if action in STUDENT_ACTIONS and user.role != "student":
        raise ApiError(403, "Only the student can cancel an appointment")

    appointment = _find_own_appointment(appointment_id, user, for_update=True)

    if action == "accept":
        _require_status(appointment, ("pending",), "accepted")
        message = optional_str(data, "message", "Message", 1000)
        if appointment.mode == "online":
            # The link sent, else the Google Meet made at booking.
            link = optional_str(data, "meeting_link", "Meeting link", 500) or appointment.meeting_link
            if not link:
                raise ApiError(400, "Add a meeting link to accept an online session")
            appointment.meeting_link = link
        else:
            location = (
                optional_str(data, "location", "Location", 255)
                or appointment.location
                or appointment.counselor.counselor_profile.address
            )
            if not location:
                raise ApiError(400, "Add a location (or set your address) to accept an offline session")
            appointment.location = location
        if "message" in data:
            appointment.counselor_message = message
        appointment.status = "accepted"

    elif action == "decline":
        _require_status(appointment, ("pending",), "declined")
        if "message" in data:
            appointment.counselor_message = optional_str(data, "message", "Message", 1000)
        appointment.status = "declined"

    elif action == "update":
        _require_status(appointment, ("accepted",), "updated")
        if not any(key in data for key in ("meeting_link", "location", "message")):
            raise ApiError(400, "Send meeting_link, location or message to update")
        link = optional_str(data, "meeting_link", "Meeting link", 500) if "meeting_link" in data else appointment.meeting_link
        location = optional_str(data, "location", "Location", 255) if "location" in data else appointment.location
        message = optional_str(data, "message", "Message", 1000) if "message" in data else appointment.counselor_message
        if appointment.mode == "online" and not link:
            raise ApiError(400, "Online sessions need a meeting link")
        if appointment.mode == "offline" and not location:
            raise ApiError(400, "Offline sessions need a location")
        appointment.meeting_link, appointment.location, appointment.counselor_message = link, location, message

    elif action == "complete":
        _require_status(appointment, ("accepted",), "completed")
        appointment.status = "completed"

    elif action == "cancel":
        _require_status(appointment, ACTIVE_STATUSES, "cancelled")
        appointment.status = "cancelled"

    db.session.commit()
    if action != "complete":
        calendar_sync.sync(appointment)
    return {"appointment": appointment.to_dict()}
