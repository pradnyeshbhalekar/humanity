"""Encrypts Google refresh tokens at rest (Fernet, key from TOKEN_ENCRYPTION_KEY).

Without a valid key, Calendar sync is off: nothing is encrypted or stored, and stored tokens read as
missing. Sign-in itself does not need the key.
"""

from cryptography.fernet import Fernet, InvalidToken
from flask import current_app


def _fernet() -> Fernet | None:
    key = current_app.config.get("TOKEN_ENCRYPTION_KEY")
    if not key:
        return None
    try:
        return Fernet(key)
    except (ValueError, TypeError):
        return None


def encryption_ready() -> bool:
    return _fernet() is not None


def encrypt_token(value: str) -> str | None:
    fernet = _fernet()
    if fernet is None:
        return None
    return fernet.encrypt(value.encode()).decode()


def decrypt_token(value: str | None) -> str | None:
    """None when there is no token, no key, or the token was encrypted with another key."""
    fernet = _fernet()
    if fernet is None or not value:
        return None
    try:
        return fernet.decrypt(value.encode()).decode()
    except InvalidToken:
        return None
