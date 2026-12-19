"""Every network call to Google lives here, in small functions that tests monkeypatch.

- OAuth: build_auth_url, exchange_code, verify_id_token
- Calendar (counselor's primary calendar, via their refresh token): create_event, update_event, delete_event
"""

from urllib.parse import quote, urlencode

import requests
from flask import current_app
from google.auth.exceptions import GoogleAuthError, RefreshError, TransportError
from google.auth.transport.requests import AuthorizedSession, Request
from google.oauth2 import id_token
from google.oauth2.credentials import Credentials

AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
EVENTS_URL = "https://www.googleapis.com/calendar/v3/calendars/primary/events"

SIGN_IN_SCOPES = ("openid", "email", "profile")
CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events"

TIMEOUT = 10  # seconds per HTTP call


class GoogleError(Exception):
    """A Google call failed. The message is safe to log (it never contains tokens)."""


class CalendarAccessRevoked(GoogleError):
    """The counselor's refresh token no longer works (access revoked, or calendar scope removed)."""


def is_configured() -> bool:
    return bool(current_app.config.get("GOOGLE_CLIENT_ID") and current_app.config.get("GOOGLE_CLIENT_SECRET"))


def scopes_for(role: str) -> list[str]:
    return [*SIGN_IN_SCOPES, CALENDAR_SCOPE] if role == "counselor" else list(SIGN_IN_SCOPES)


def build_auth_url(role: str, state: str) -> str:
    params = {
        "client_id": current_app.config["GOOGLE_CLIENT_ID"],
        "redirect_uri": current_app.config["GOOGLE_REDIRECT_URI"],
        "response_type": "code",
        "scope": " ".join(scopes_for(role)),
        "state": state,
    }
    if role == "counselor":
        # Offline access + consent prompt so Google returns a refresh token for Calendar sync.
        params.update(access_type="offline", prompt="consent", include_granted_scopes="true")
    return f"{AUTH_URL}?{urlencode(params)}"


def exchange_code(code: str) -> dict:
    """Swap an authorization code for tokens: {access_token, id_token, scope, refresh_token?, ...}."""
    try:
        response = requests.post(
            TOKEN_URL,
            data={
                "code": code,
                "client_id": current_app.config["GOOGLE_CLIENT_ID"],
                "client_secret": current_app.config["GOOGLE_CLIENT_SECRET"],
                "redirect_uri": current_app.config["GOOGLE_REDIRECT_URI"],
                "grant_type": "authorization_code",
            },
            timeout=TIMEOUT,
        )
    except requests.RequestException as exc:
        raise GoogleError(f"Google token endpoint unreachable: {exc.__class__.__name__}") from exc
    try:
        data = response.json()
    except ValueError:
        data = {}
    if response.status_code != 200 or not isinstance(data, dict) or "id_token" not in data:
        detail = (data.get("error_description") or data.get("error")) if isinstance(data, dict) else None
        raise GoogleError(f"Google code exchange failed ({response.status_code}): {detail or 'no id_token'}")
    return data


def verify_id_token(token: str) -> dict:
    """Check the ID token's signature, issuer, audience and expiry. Returns its claims."""
    try:
        return id_token.verify_oauth2_token(
            token, Request(), current_app.config["GOOGLE_CLIENT_ID"], clock_skew_in_seconds=10
        )
    except (ValueError, GoogleAuthError) as exc:
        raise GoogleError(f"Google ID token rejected: {exc}") from exc


# ---------- Calendar ----------


def _calendar_request(refresh_token: str, method: str, path: str = "", **kwargs) -> requests.Response:
    credentials = Credentials(
        None,
        refresh_token=refresh_token,
        token_uri=TOKEN_URL,
        client_id=current_app.config["GOOGLE_CLIENT_ID"],
        client_secret=current_app.config["GOOGLE_CLIENT_SECRET"],
        scopes=[CALENDAR_SCOPE],
    )
    try:
        with AuthorizedSession(credentials) as session:
            response = session.request(method, EVENTS_URL + path, timeout=TIMEOUT, **kwargs)
    except RefreshError as exc:
        if "invalid_grant" in str(exc):
            raise CalendarAccessRevoked("Google refused the refresh token (invalid_grant)") from exc
        raise GoogleError(f"Could not refresh Google access: {exc}") from exc
    except (TransportError, requests.RequestException) as exc:
        raise GoogleError(f"Google Calendar unreachable: {exc.__class__.__name__}") from exc

    if response.status_code == 401 or (
        response.status_code == 403
        and ("insufficientPermissions" in response.text or "ACCESS_TOKEN_SCOPE_INSUFFICIENT" in response.text)
    ):
        raise CalendarAccessRevoked(f"Google Calendar returned {response.status_code}")
    return response


def _event_path(event_id: str) -> str:
    return "/" + quote(event_id, safe="")


def _raise_for_status(response: requests.Response, action: str):
    if response.status_code >= 400:
        raise GoogleError(f"Google Calendar {action} failed ({response.status_code}): {response.text[:300]}")


def create_event(refresh_token: str, body: dict) -> dict:
    """Insert an event; returns the created event (with `id`, and `hangoutLink` when a Meet was requested)."""
    response = _calendar_request(
        refresh_token, "POST", params={"conferenceDataVersion": 1, "sendUpdates": "all"}, json=body
    )
    _raise_for_status(response, "create")
    return response.json()


def update_event(refresh_token: str, event_id: str, body: dict) -> dict:
    """Patch the given fields of an event; returns the updated event."""
    response = _calendar_request(
        refresh_token,
        "PATCH",
        _event_path(event_id),
        params={"conferenceDataVersion": 1, "sendUpdates": "all"},
        json=body,
    )
    _raise_for_status(response, "update")
    return response.json()


def delete_event(refresh_token: str, event_id: str) -> None:
    """Delete an event and email the guests. An event that is already gone counts as deleted."""
    response = _calendar_request(refresh_token, "DELETE", _event_path(event_id), params={"sendUpdates": "all"})
    if response.status_code in (404, 410):
        return
    _raise_for_status(response, "delete")


def meet_link(event: dict) -> str | None:
    """The Google Meet URL of an event, if it has one."""
    if event.get("hangoutLink"):
        return event["hangoutLink"]
    for entry in (event.get("conferenceData") or {}).get("entryPoints") or []:
        if entry.get("entryPointType") == "video" and entry.get("uri"):
            return entry["uri"]
    return None
