from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    false,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from . import bhs
from .crypto import decrypt_token
from .extensions import db

IST = ZoneInfo("Asia/Kolkata")

ROLES = ("student", "counselor")
COUNSELOR_TYPES = ("campus", "external")
MODES = ("online", "offline")
STATUSES = ("pending", "accepted", "declined", "cancelled", "completed")
ACTIVE_STATUSES = ("pending", "accepted")  # statuses that hold a counselor's slot

ACTIVE_SLOT_INDEX = "uq_appointments_counselor_active_slot"
MAX_STUDY_YEAR = 6  # year of study 1..6, where 6 means "6th year or later"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def iso(value: datetime | None) -> str | None:
    """ISO 8601 in IST, e.g. 2026-12-19T10:00:00+05:30."""
    if value is None:
        return None
    return value.astimezone(IST).isoformat(timespec="seconds")


def _sql_in(values) -> str:
    return ", ".join(f"'{value}'" for value in values)


def _timestamp(**kwargs):
    return mapped_column(DateTime(timezone=True), default=utcnow, server_default=func.now(), **kwargs)


class User(db.Model):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    role: Mapped[str] = mapped_column(String(16))
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254), unique=True)  # stored trimmed + lower-cased
    # Google account id (the ID token's `sub`). Set at the first Google sign-in.
    google_sub: Mapped[str | None] = mapped_column(String(255), unique=True)
    # Google profile photo (the ID token's `picture`), refreshed at every sign-in.
    avatar_url: Mapped[str | None] = mapped_column(String(500))
    # Counselors only: Google refresh token for Calendar sync, Fernet-encrypted (see crypto.py).
    google_refresh_token: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(String(32))
    # Student: their college. Counselor: campus name for campus counselors, NULL for external ones.
    institution: Mapped[str | None] = mapped_column(String(200))
    # Students only: degree programme (e.g. "B.Tech Computer Science") and year of study.
    degree: Mapped[str | None] = mapped_column(String(120))
    study_year: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = _timestamp()

    counselor_profile: Mapped["CounselorProfile | None"] = relationship(
        back_populates="user", uselist=False, lazy="joined", cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint(f"role IN ({_sql_in(ROLES)})", name="role"),
        CheckConstraint(f"study_year IS NULL OR study_year BETWEEN 1 AND {MAX_STUDY_YEAR}", name="study_year"),
    )

    @property
    def profile_complete(self) -> bool:
        if self.role == "counselor":
            return self.counselor_profile is not None
        return bool(self.institution and self.degree and self.study_year)

    def calendar_refresh_token(self) -> str | None:
        """Decrypted refresh token when this counselor's Google Calendar is connected, else None."""
        if self.role != "counselor":
            return None
        return decrypt_token(self.google_refresh_token)

    @property
    def calendar_connected(self) -> bool:
        return self.calendar_refresh_token() is not None

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "role": self.role,
            "name": self.name,
            "email": self.email,
            "avatar_url": self.avatar_url,
            "phone": self.phone,
            "institution": self.institution,
            "degree": self.degree,
            "year": self.study_year,
            "created_at": iso(self.created_at),
            "profile_complete": self.profile_complete,
            "calendar_connected": self.calendar_connected,
            "counselor": self.counselor_dict() if self.role == "counselor" and self.counselor_profile else None,
        }

    def counselor_dict(self) -> dict:
        profile = self.counselor_profile
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "type": profile.type,
            "institution": self.institution if profile.type == "campus" else None,
            "bio": profile.bio,
            "qualifications": profile.qualifications,
            "experience_years": profile.experience_years,
            "languages": profile.languages,
            "city": profile.city,
            "address": profile.address,
            "offers_online": profile.offers_online,
            "offers_offline": profile.offers_offline,
        }

    def student_summary(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "phone": self.phone,
            "institution": self.institution,
            "degree": self.degree,
            "year": self.study_year,
        }


class CounselorProfile(db.Model):
    __tablename__ = "counselor_profiles"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    type: Mapped[str] = mapped_column(String(16))
    bio: Mapped[str] = mapped_column(Text)
    qualifications: Mapped[str | None] = mapped_column(String(255))
    experience_years: Mapped[int | None] = mapped_column(Integer)
    languages: Mapped[str | None] = mapped_column(String(255))
    city: Mapped[str] = mapped_column(String(120))
    address: Mapped[str | None] = mapped_column(String(255))
    offers_online: Mapped[bool] = mapped_column(default=False, server_default=false())
    offers_offline: Mapped[bool] = mapped_column(default=False, server_default=false())

    user: Mapped[User] = relationship(back_populates="counselor_profile")

    __table_args__ = (
        CheckConstraint(f"type IN ({_sql_in(COUNSELOR_TYPES)})", name="type"),
        CheckConstraint("offers_online OR offers_offline", name="offers_a_mode"),
        CheckConstraint("experience_years IS NULL OR experience_years >= 0", name="experience_years"),
    )


class Assessment(db.Model):
    __tablename__ = "assessments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    answers: Mapped[list] = mapped_column(JSONB)
    score: Mapped[int] = mapped_column(Integer)
    severity: Mapped[str] = mapped_column(String(16))
    created_at: Mapped[datetime] = _timestamp()

    __table_args__ = (
        CheckConstraint("score BETWEEN 0 AND 20", name="score"),
        CheckConstraint(f"severity IN ({_sql_in(bhs.SEVERITIES)})", name="severity"),
        # "latest assessment for this student" and "my assessments, newest first"
        Index("ix_assessments_student_created", "student_id", "created_at"),
    )

    def to_dict(self) -> dict:
        return assessment_dict(self.id, self.score, self.severity, self.answers, self.created_at)


def assessment_dict(id, score, severity, answers, created_at) -> dict:
    return {
        "id": id,
        "score": score,
        "severity": severity,
        "label": bhs.LABELS[severity],
        "can_book": severity in bhs.BOOKABLE_SEVERITIES,
        "answers": answers,
        "created_at": iso(created_at),
    }


class Appointment(db.Model):
    __tablename__ = "appointments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    counselor_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    assessment_id: Mapped[int] = mapped_column(ForeignKey("assessments.id", ondelete="CASCADE"))
    status: Mapped[str] = mapped_column(String(16), default="pending", server_default="pending")
    mode: Mapped[str] = mapped_column(String(16))
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    note: Mapped[str | None] = mapped_column(Text)
    counselor_message: Mapped[str | None] = mapped_column(Text)
    meeting_link: Mapped[str | None] = mapped_column(String(500))
    location: Mapped[str | None] = mapped_column(String(255))
    # The event in the counselor's primary Google Calendar, while one exists.
    google_event_id: Mapped[str | None] = mapped_column(String(1024))
    created_at: Mapped[datetime] = _timestamp()
    updated_at: Mapped[datetime] = _timestamp(onupdate=utcnow)

    student: Mapped[User] = relationship(foreign_keys=[student_id], lazy="joined")
    counselor: Mapped[User] = relationship(foreign_keys=[counselor_id], lazy="joined")
    assessment: Mapped[Assessment] = relationship(lazy="joined")

    __table_args__ = (
        CheckConstraint(f"status IN ({_sql_in(STATUSES)})", name="status"),
        CheckConstraint(f"mode IN ({_sql_in(MODES)})", name="mode"),
        Index("ix_appointments_counselor_scheduled", "counselor_id", "scheduled_at"),
        Index("ix_appointments_student_scheduled", "student_id", "scheduled_at"),
        # A counselor slot can be held by only one pending/accepted appointment.
        Index(
            ACTIVE_SLOT_INDEX,
            "counselor_id",
            "scheduled_at",
            unique=True,
            postgresql_where=text(f"status IN ({_sql_in(ACTIVE_STATUSES)})"),
        ),
    )

    def to_dict(self) -> dict:
        local = self.scheduled_at.astimezone(IST)
        return {
            "id": self.id,
            "status": self.status,
            "mode": self.mode,
            "date": local.date().isoformat(),
            "time": local.strftime("%H:%M"),
            "scheduled_at": iso(self.scheduled_at),
            "note": self.note,
            "counselor_message": self.counselor_message,
            "meeting_link": self.meeting_link,
            "location": self.location,
            "in_calendar": self.google_event_id is not None,
            "created_at": iso(self.created_at),
            "updated_at": iso(self.updated_at),
            "counselor": self.counselor.counselor_dict(),
            "student": self.student.student_summary(),
            "assessment": self.assessment.to_dict(),
        }
