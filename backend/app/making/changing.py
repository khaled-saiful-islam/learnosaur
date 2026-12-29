"""A parent changes one question of a game (SHARE-4). It's checked again before it's saved."""

import asyncio
from collections.abc import Mapping
from datetime import timedelta
from typing import Any, cast, get_args
from uuid import UUID

from fastapi import HTTPException, status
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.access.routes import wait_for
from app.access.service import Actor
from app.children.service import list_children
from app.errors import log_where
from app.games.content import (
    GameContent,
    MatchContent,
    Pair,
    Question,
    check_changed,
    questions,
    read_content,
    texts_in,
)
from app.games.models import Game
from app.games.service import GameNotFoundError
from app.making import limits
from app.making.check_limit import CheckLimit
from app.making.heard import said_of
from app.making.names import names_in
from app.making.parts import Changed, Checker
from app.values import Subject
from app.voice.words import words_in

NAME_IN_IT = "Leave your child's name out. AI checks every question, and we never give it a name."
# Every field a parent can get wrong. A field we don't know isn't repeated in the reply.
_FIELDS = {name for kind in get_args(Question) for name in kind.model_fields}

# Whatever a parent changes, a question keeps these.
_KEPT = ("id", "goal", "table")


class WrongFieldError(Exception):
    """A field that's empty, too long or missing. The reply names it, as for any other form."""

    def __init__(self, field: str) -> None:
        super().__init__()
        self.field = field


class WrongQuestionError(Exception):
    """The question makes no sense or its answer isn't right. `problem` is for the parent."""

    def __init__(self, problem: str) -> None:
        super().__init__()
        self.problem = problem


class QuestionNotFoundError(HTTPException):
    def __init__(self) -> None:
        super().__init__(status.HTTP_404_NOT_FOUND, "We can't find that question.")


class QuestionChangedError(HTTPException):
    """The same question was changed on another device since this parent opened it."""

    detail = "Someone changed this question a moment ago. Look again, then change it."

    def __init__(self) -> None:
        super().__init__(status.HTTP_409_CONFLICT, self.detail)


class OtherPairChangedError(QuestionChangedError):
    """Each pair was right beside the old one. Whether they're right together, nobody checked."""

    detail = "Someone changed another pair a moment ago. Look again, then change yours."


class NoCheckError(HTTPException):
    """We can't tell if it's right, so it isn't saved (GAME-4)."""

    def __init__(self) -> None:
        detail = "We can't check your change just now, so it isn't saved. Try again in a minute."
        super().__init__(status.HTTP_503_SERVICE_UNAVAILABLE, detail)


class TooManyChecksError(HTTPException):
    def __init__(self, pause: timedelta) -> None:
        detail = (
            "You've changed a lot of questions this hour, so this one isn't saved. Try again later."
        )
        super().__init__(status.HTTP_429_TOO_MANY_REQUESTS, detail, wait_for(pause))


_limit = CheckLimit()


async def change_question(
    db: AsyncSession,
    parent: Actor,
    game_id: UUID,
    item_id: str,
    sent: Mapping[str, Any],
    check: Checker,
) -> frozenset[str]:
    """Save one question if it's right. Two parents can change different ones at the same time.

    `sent` is the new question, with the one the parent saw as `instead_of`. If that's no longer
    what we have, it isn't saved: they'd undo a change they don't know about.

    Returns the words the game no longer has, because their sounds can go too.
    """
    game = await _find(db, parent, game_id)
    content = read_content(game.content)
    before = _question(content, item_id)
    new = _read(sent, game.content, before)
    if _is_saved(new, before):
        return frozenset()
    nicknames = [child.nickname for child in await list_children(db, parent.parent_id)]
    if _names_someone(new, before, nicknames):
        raise WrongQuestionError(NAME_IN_IT)
    # From here on AI is asked, whatever comes of it.
    if pause := _limit.count(parent.parent_id):
        raise TooManyChecksError(pause)
    new = _for_the_voice(new)
    changed = _with(game.content, before, _fields(new))
    # The check can take seconds. Others need the database meanwhile.
    await db.close()
    about = Changed(game.year, cast("Subject", game.subject), game.title, changed, item_id)
    await _check(check, about)

    game = await _find(db, parent, game_id, lock=True)
    latest = read_content(game.content)
    now = _question(latest, item_id)
    if now == new:  # The same change was sent twice, and the other one was first.
        return frozenset()
    if now != before:
        raise QuestionChangedError
    # Again, because another question may have changed: no two may be the same.
    saved = _with(game.content, before, _fields(new))
    # One that was deleted meanwhile isn't in the way of anything.
    were_beside = _beside(before, content)
    if any(it not in were_beside for it in _beside(before, latest)):
        raise OtherPairChangedError
    gone = words_in(latest) - words_in(saved)
    game.content = saved.model_dump(mode="json")
    await db.commit()
    return gone


async def _find(db: AsyncSession, parent: Actor, game_id: UUID, lock: bool = False) -> Game:
    theirs = select(Game).where(Game.id == game_id, Game.parent_id == parent.parent_id)
    # A child can start a round of it meanwhile.
    game = await db.scalar(theirs.with_for_update(key_share=True) if lock else theirs)
    if game is None:
        raise GameNotFoundError
    return game


def _question(content: GameContent, item_id: str) -> Question:
    for question in questions(content):
        if question.id == item_id:
            return question
    raise QuestionNotFoundError


def _beside(question: Question, content: GameContent) -> list[Question]:
    """What lies on the table with this pair. A question of another type stands by itself."""
    if not isinstance(question, Pair) or not isinstance(content, MatchContent):
        return []
    return [it for it in content.pairs if it.table == question.table]


def _read(sent: Mapping[str, Any], game: Mapping[str, Any], before: Question) -> Question:
    """The new question, if it fits and the parent saw what we have now.

    Nothing may work on its texts before this: they can be of any length.
    """
    seen = sent.get("instead_of")
    if not isinstance(seen, dict):
        raise WrongFieldError("instead_of")
    new = {name: it for name, it in sent.items() if name not in (*_KEPT, "instead_of")}
    if new.get("say") == seen.get("say") and _first_text(new) != _first_text(seen):
        # The voice would go on reading the old words.
        new = {**new, "say": None}
    is_late = not _is_the_same(before, seen)
    try:
        question = _question(_with(game, before, new), before.id)
    except (WrongFieldError, WrongQuestionError) as error:
        if is_late:  # What they have to look at first is the other change.
            raise QuestionChangedError from error
        raise
    # After a lost reply the screen sends the same change again. That undoes nothing.
    if is_late and not _is_saved(question, before):
        raise QuestionChangedError
    return question


def _is_the_same(question: Question, sent: Mapping[str, Any]) -> bool:
    """The screen may leave out what stays anyway."""
    fields = question.model_dump(mode="json", exclude=set(_KEPT))
    return all(sent.get(name) == it for name, it in fields.items())


def _is_saved(new: Question, stored: Question) -> bool:
    """Is there nothing to do? The screen doesn't know what we made of it for the voice."""
    silent = {"say": None}
    if new.model_copy(update=silent) != stored.model_copy(update=silent):
        return False
    return stored.say in {new.say, _for_the_voice(new).say}


def _for_the_voice(question: Question) -> Question:
    """With what to read aloud, if its own words would say the answer."""
    if question.say:
        return question
    return question.model_copy(update={"say": said_of(_fields(question))})


def _fields(question: Question) -> dict[str, Any]:
    return question.model_dump(mode="json")


def _with(raw: Mapping[str, Any], old: Question, new: Mapping[str, Any]) -> GameContent:
    """The game with this question in the old one's place, if it fits."""
    before = old.model_dump(mode="json", include=set(_KEPT))
    question = {**new, **before}
    key = "pairs" if raw["type"] == "match" else "items"
    everything = [question if it["id"] == old.id else it for it in raw[key]]
    game: dict[str, Any] = {**raw, key: everything}
    try:
        return check_changed(game)
    except ValidationError as error:
        raise _in_plain_words(error) from error


def _first_text(question: Mapping[str, Any]) -> Any:
    return next((question[name] for name in ("ask", "text", "left") if name in question), None)


def _in_plain_words(error: ValidationError) -> WrongFieldError | WrongQuestionError:
    """Our own rules say what's wrong in a sentence. For the rest, the name of the field will do."""
    first = error.errors()[0]
    cause = first.get("ctx", {}).get("error")
    if isinstance(cause, ValidationError):  # One of our rules uses the others.
        return _in_plain_words(cause)
    if isinstance(cause, ValueError):
        return WrongQuestionError(str(cause))
    return WrongFieldError(next((str(it) for it in first["loc"] if it in _FIELDS), "question"))


def _names_someone(question: Question, before: Question, nicknames: list[str]) -> bool:
    """AI must never get a child's name (SAFE-4). A word that was there already may stay.

    It must be the same word in the same capitals: "roses" is no reason to let "Rose" through.
    """
    new, old = (
        " \n ".join(texts_in(it.model_dump(exclude={"id", "group", "goal"})))
        for it in (question, before)
    )
    return not names_in(new, nicknames) <= names_in(old, nicknames)


async def _check(check: Checker, changed: Changed) -> None:
    try:
        async with asyncio.timeout(limits.A_CHECK_TAKES_AT_MOST.total_seconds()):
            problem = await check(changed)
    except Exception as error:
        log_where("Checking a changed question", error)
        raise NoCheckError from error
    if problem:
        raise WrongQuestionError(problem)
