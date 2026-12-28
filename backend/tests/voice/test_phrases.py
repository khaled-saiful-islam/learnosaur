"""What the app itself says in a game must be sayable too."""

from app.voice.sounds import PHRASES


def test_our_own_phrases() -> None:
    assert all(0 < len(phrase) <= 160 for phrase in PHRASES)
