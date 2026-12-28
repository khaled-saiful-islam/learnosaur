"""What the web server may write down about a request."""

import logging
from copy import copy


def without_question(record: logging.LogRecord) -> logging.LogRecord:
    """Leave out what comes after "?" in an address: for the voice, that's the words of a game."""
    if not isinstance(record.args, tuple):
        return record
    kept = copy(record)
    kept.args = tuple(it.partition("?")[0] if isinstance(it, str) else it for it in record.args)
    return kept


def keep_words_out() -> None:
    logging.getLogger("uvicorn.access").addFilter(without_question)
