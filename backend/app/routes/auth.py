from flask import Blueprint, g
from psycopg import errors as pg_errors
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from ..auth import create_token, login_required
from ..errors import ApiError
from ..extensions import db
from ..models import COUNSELOR_TYPES, MAX_STUDY_YEAR, ROLES, CounselorProfile, User
from ..validation import (
    email_field,
    json_body,
    normalize_institution,
    optional_bool,
    optional_int,
    optional_str,
    required_int,
    required_str,
)

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

MIN_PASSWORD = 8
MAX_PASSWORD = 128

PROFILE_FIELDS = (
    "type",
    "bio",
    "qualifications",
    "experience_years",
    "languages",
    "city",
    "address",
    "offers_online",
    "offers_offline",
)


def parse_counselor_fields(data: dict, current: dict | None = None) -> dict:
    """Validate Counselor fields. With `current` (existing values) only keys present in `data`
    are read: a partial update. Returns the merged profile fields plus "institution"."""
    partial = current is not None
    out = dict(current or {})

    def given(key):
        return key in data if partial else True

    if given("type"):
        if data.get("type") not in COUNSELOR_TYPES:
            raise ApiError(400, "type must be 'campus' or 'external'")
        out["type"] = data["type"]
    if given("institution"):
        out["institution"] = normalize_institution(optional_str(data, "institution", "Institution", 200))
    if given("bio"):
        out["bio"] = required_str(data, "bio", "Bio", 2000)
    if given("city"):
        out["city"] = required_str(data, "city", "City", 120)
    for key, label in (("qualifications", "Qualifications"), ("languages", "Languages"), ("address", "Address")):
        if given(key):
            out[key] = optional_str(data, key, label, 255)
    if given("experience_years"):
        out["experience_years"] = optional_int(data, "experience_years", "Experience (years)", 0, 80)
    for key, label in (("offers_online", "offers_online"), ("offers_offline", "offers_offline")):
        if given(key):
            out[key] = optional_bool(data, key, label)

    if out["type"] == "campus":
        if not out.get("institution"):
            raise ApiError(400, "Institution is required for campus counselors")
    else:
        out["institution"] = None
    if not (out["offers_online"] or out["offers_offline"]):
        raise ApiError(400, "Offer at least one of online or offline sessions")
    return out


def degree_field(data: dict) -> str:
    return required_str(data, "degree", "Degree", 120)


def year_field(data: dict) -> int:
    return required_int(data, "year", "Year of study", 1, MAX_STUDY_YEAR)


def password_field(data: dict) -> str:
    password = data.get("password")
    if not isinstance(password, str) or len(password) < MIN_PASSWORD:
        raise ApiError(400, f"Password must be at least {MIN_PASSWORD} characters")
    if len(password) > MAX_PASSWORD:
        raise ApiError(400, f"Password must be at most {MAX_PASSWORD} characters")
    return password


def email_taken(email: str) -> bool:
    return db.session.execute(select(User.id).where(User.email == email)).first() is not None


@bp.post("/register")
def register():
    data = json_body()
    role = data.get("role")
    if role not in ROLES:
        raise ApiError(400, "role must be 'student' or 'counselor'")
    name = required_str(data, "name", "Name", 120)
    email = email_field(data)
    password = password_field(data)
    phone = optional_str(data, "phone", "Phone", 32)

    profile = None
    degree = study_year = None
    if role == "student":
        institution = normalize_institution(required_str(data, "institution", "Institution", 200))
        degree = degree_field(data)
        study_year = year_field(data)
    else:
        fields = parse_counselor_fields(data)
        institution = fields.pop("institution")
        profile = CounselorProfile(**fields)

    if email_taken(email):
        raise ApiError(409, "An account with this email already exists")

    user = User(
        role=role,
        name=name,
        email=email,
        password_hash=generate_password_hash(password),
        phone=phone,
        institution=institution,
        degree=degree,
        study_year=study_year,
        counselor_profile=profile,
    )
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError as exc:  # lost a race with another sign-up for the same email
        db.session.rollback()
        if isinstance(exc.orig, pg_errors.UniqueViolation):
            raise ApiError(409, "An account with this email already exists")
        raise
    return {"token": create_token(user), "user": user.to_dict()}, 201


@bp.post("/login")
def login():
    data = json_body()
    email, password = data.get("email"), data.get("password")
    if not isinstance(email, str) or not email.strip() or not isinstance(password, str) or not password:
        raise ApiError(400, "Email and password are required")
    user = db.session.execute(select(User).where(User.email == email.strip().lower())).scalar_one_or_none()
    if user is None or not check_password_hash(user.password_hash, password):
        raise ApiError(401, "Invalid email or password")
    return {"token": create_token(user), "user": user.to_dict()}


@bp.get("/me")
@login_required
def me():
    return {"user": g.user.to_dict()}


@bp.put("/me")
@login_required
def update_me():
    user: User = g.user
    data = json_body()

    name = required_str(data, "name", "Name", 120) if "name" in data else user.name
    phone = optional_str(data, "phone", "Phone", 32) if "phone" in data else user.phone

    if user.role == "student":
        institution = user.institution
        if "institution" in data:
            institution = normalize_institution(required_str(data, "institution", "Institution", 200))
        user.institution = institution
        if "degree" in data:
            user.degree = degree_field(data)
        if "year" in data:
            user.study_year = year_field(data)
    else:
        profile = user.counselor_profile
        current = {key: getattr(profile, key) for key in PROFILE_FIELDS}
        current["institution"] = user.institution
        fields = parse_counselor_fields(data, current)
        user.institution = fields.pop("institution")
        for key, value in fields.items():
            setattr(profile, key, value)

    user.name = name
    user.phone = phone
    db.session.commit()
    return {"user": user.to_dict()}
