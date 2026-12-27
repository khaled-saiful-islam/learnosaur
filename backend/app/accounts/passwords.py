"""Hashing for passwords and PINs."""

import hashlib
import hmac
import unicodedata

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error, InvalidHashError

from app.config import settings

_hasher = PasswordHasher()  # Argon2id


def _with_key(value: str) -> str:
    """Mix in the server's key. A PIN has only 10,000 possibilities, so without the key
    anyone holding a copy of the database could try them all. Keyboards send accented letters
    in different ways, so those are made the same first."""
    typed = unicodedata.normalize("NFC", value).encode()
    return hmac.new(settings.secret_key.encode(), typed, hashlib.sha256).hexdigest()


def hash_secret(value: str) -> str:
    return _hasher.hash(_with_key(value))


def verify_secret(value: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, _with_key(value))
    except (Argon2Error, InvalidHashError):
        return False
