"""Random tokens kept in cookies. The database only ever holds their hashes."""

import hashlib
import secrets


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """A plain hash is enough: the token is long and random, so it can't be guessed."""
    return hashlib.sha256(token.encode()).hexdigest()
