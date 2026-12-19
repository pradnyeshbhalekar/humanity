from datetime import datetime, time, timedelta

from flask import Blueprint, g, request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import contains_eager

from ..auth import login_required
from ..errors import ApiError
from ..extensions import db
from ..models import ACTIVE_STATUSES, COUNSELOR_TYPES, IST, MODES, Appointment, CounselorProfile, User
from ..validation import parse_date

bp = Blueprint("counselors", __name__, url_prefix="/api/counselors")


def get_counselor_or_404(counselor_id: int) -> User:
    user = db.session.get(User, counselor_id)
    if user is None or user.role != "counselor" or user.counselor_profile is None:
        raise ApiError(404, "Counselor not found")
    return user


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _arg(name: str) -> str | None:
    value = request.args.get(name, "").strip()
    return value or None


@bp.get("")
@login_required
def list_counselors():
    type_, mode, q = _arg("type"), _arg("mode"), _arg("q")
    if type_ is not None and type_ not in COUNSELOR_TYPES:
        raise ApiError(400, "type must be 'campus' or 'external'")
    if mode is not None and mode not in MODES:
        raise ApiError(400, "mode must be 'online' or 'offline'")

    stmt = (
        select(User)
        .join(CounselorProfile, CounselorProfile.user_id == User.id)
        .options(contains_eager(User.counselor_profile))
    )

    user: User = g.user
    # Students only ever see campus counselors from their own institution.
    same_campus = (CounselorProfile.type == "campus") & (
        func.lower(func.trim(User.institution)) == (user.institution or "").strip().lower()
    )
    if type_ == "campus":
        stmt = stmt.where(same_campus if user.role == "student" else CounselorProfile.type == "campus")
    elif type_ == "external":
        stmt = stmt.where(CounselorProfile.type == "external")
    elif user.role == "student":
        stmt = stmt.where(or_(CounselorProfile.type == "external", same_campus))

    if mode == "online":
        stmt = stmt.where(CounselorProfile.offers_online.is_(True))
    elif mode == "offline":
        stmt = stmt.where(CounselorProfile.offers_offline.is_(True))

    if q:
        pattern = f"%{_escape_like(q)}%"
        stmt = stmt.where(
            or_(
                User.name.ilike(pattern, escape="\\"),
                CounselorProfile.city.ilike(pattern, escape="\\"),
                CounselorProfile.languages.ilike(pattern, escape="\\"),
                CounselorProfile.bio.ilike(pattern, escape="\\"),
            )
        )

    counselors = db.session.execute(stmt.order_by(User.name, User.id)).scalars().all()
    return {"counselors": [counselor.counselor_dict() for counselor in counselors]}


@bp.get("/<int:counselor_id>")
@login_required
def get_counselor(counselor_id: int):
    return {"counselor": get_counselor_or_404(counselor_id).counselor_dict()}


@bp.get("/<int:counselor_id>/booked")
@login_required
def booked_slots(counselor_id: int):
    day = parse_date(request.args.get("date"))
    get_counselor_or_404(counselor_id)
    start = datetime.combine(day, time(0, 0), tzinfo=IST)
    end = start + timedelta(days=1)
    rows = db.session.execute(
        select(Appointment.scheduled_at)
        .where(
            Appointment.counselor_id == counselor_id,
            Appointment.status.in_(ACTIVE_STATUSES),
            Appointment.scheduled_at >= start,
            Appointment.scheduled_at < end,
        )
        .order_by(Appointment.scheduled_at)
    ).scalars()
    return {"date": day.isoformat(), "booked": [value.astimezone(IST).strftime("%H:%M") for value in rows]}
