"""Small helpers for validating JSON request bodies. Each raises ApiError(400, ...) on bad input."""

import re
from datetime import date

from flask import request

from .errors import ApiError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError(400, "Request body must be a JSON object")
    return data


def required_str(data: dict, key: str, label: str, max_len: int) -> str:
    value = data.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ApiError(400, f"{label} is required")
    value = value.strip()
    if len(value) > max_len:
        raise ApiError(400, f"{label} must be at most {max_len} characters")
    return value


def optional_str(data: dict, key: str, label: str, max_len: int) -> str | None:
    """Missing, null and blank all mean None."""
    value = data.get(key)
    if value is None:
        return None
    if not isinstance(value, str):
        raise ApiError(400, f"{label} must be text")
    value = value.strip()
    if len(value) > max_len:
        raise ApiError(400, f"{label} must be at most {max_len} characters")
    return value or None


def optional_bool(data: dict, key: str, label: str) -> bool:
    """Missing or null means False."""
    value = data.get(key)
    if value is None:
        return False
    if type(value) is not bool:
        raise ApiError(400, f"{label} must be true or false")
    return value


def optional_int(data: dict, key: str, label: str, minimum: int, maximum: int) -> int | None:
    value = data.get(key)
    if value is None:
        return None
    if type(value) is not int or not minimum <= value <= maximum:
        raise ApiError(400, f"{label} must be a whole number from {minimum} to {maximum}")
    return value


def required_int(data: dict, key: str, label: str, minimum: int, maximum: int) -> int:
    value = data.get(key)
    if type(value) is not int or not minimum <= value <= maximum:
        raise ApiError(400, f"{label} must be a whole number from {minimum} to {maximum}")
    return value


def normalize_institution(value: str | None) -> str | None:
    """Trim and collapse inner whitespace so campus matching is predictable."""
    return " ".join(value.split()) if value else value


def email_field(data: dict) -> str:
    value = data.get("email")
    if not isinstance(value, str) or not value.strip():
        raise ApiError(400, "Email is required")
    value = value.strip().lower()
    if len(value) > 254 or not EMAIL_RE.match(value):
        raise ApiError(400, "Enter a valid email address")
    return value


def parse_date(value, label: str = "date") -> date:
    if not isinstance(value, str) or not DATE_RE.match(value):
        raise ApiError(400, f"{label} must be a date in YYYY-MM-DD format")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ApiError(400, f"{label} must be a valid date in YYYY-MM-DD format")
