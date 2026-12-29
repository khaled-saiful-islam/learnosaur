"""Asks one of ILMU's writing models something, and gets one JSON object back."""

import asyncio
import json
import logging
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Protocol

import httpx

from app.making.spending import spend

logger = logging.getLogger(__name__)

# Busy, or a hiccup on the way. Worth one more try.
_TRY_AGAIN = (408, 429, 500, 502, 503, 504)
_PAUSE_SECONDS = 1.0
# What an answer usually has, for those we stop waiting for: ILMU doesn't say what they cost.
_USUAL_ANSWER_TOKENS = 1_500
_LETTERS_IN_A_TOKEN = 4


@dataclass(frozen=True)
class Answer:
    said: dict[str, Any]
    tokens: int


class NoAnswerError(Exception):
    """ILMU didn't answer, or not with something we can use."""

    def __init__(self, reason: str, tokens: int = 0) -> None:
        super().__init__(reason)
        self.tokens = tokens


def about_as_many_tokens(system: str, user: str) -> int:
    """For an answer that never came. It's written all the same, and so it's paid for."""
    return (len(system) + len(user)) // _LETTERS_IN_A_TOKEN + _USUAL_ANSWER_TOKENS


class Ask(Protocol):
    async def __call__(
        self, model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer: ...


class Ilmu:
    def __init__(
        self, url: str, key: str, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        self._url = f"{url.rstrip('/')}/chat/completions"
        self._key = key
        self._transport = transport

    async def __call__(
        self, model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        if not self._key:
            raise NoAnswerError("there's no key")
        body = {
            "model": model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "max_tokens": most_tokens,
            "temperature": 0.4,
            "response_format": {"type": "json_object"},
        }
        try:
            async with asyncio.timeout(patience):
                reply = await self._post(body)
        except TimeoutError as error:
            guess = about_as_many_tokens(system, user)
            spend(model, guess)
            raise NoAnswerError(type(error).__name__, guess) from None
        except asyncio.CancelledError:
            spend(model, about_as_many_tokens(system, user))
            raise
        except httpx.HTTPError as error:
            # Only the kind of problem: the reply itself could repeat our key.
            raise NoAnswerError(type(error).__name__) from None
        if reply.status_code != httpx.codes.OK:
            raise NoAnswerError(f"status {reply.status_code}")
        return _read(model, reply)

    async def _post(self, body: dict[str, Any]) -> httpx.Response:
        headers = {"Authorization": f"Bearer {self._key}"}
        async with httpx.AsyncClient(transport=self._transport, timeout=None) as client:  # noqa: S113
            reply = await client.post(self._url, headers=headers, json=body)
            if reply.status_code in _TRY_AGAIN:
                await asyncio.sleep(_PAUSE_SECONDS)
                reply = await client.post(self._url, headers=headers, json=body)
        return reply


async def first_answer(
    ask: Ask, models: Sequence[str], system: str, user: str, *, most_tokens: int, patience: float
) -> Answer:
    """The next model is asked only when the one before it gives no answer."""
    spent = 0
    problem = "there's no model to ask"
    for model in models:
        try:
            answer = await ask(model, system, user, most_tokens=most_tokens, patience=patience)
        except NoAnswerError as error:
            spent += error.tokens
            problem = str(error)
            logger.warning("%s gave no answer: %s", model, error)
        else:
            return Answer(answer.said, answer.tokens + spent)
    raise NoAnswerError(problem, spent)


def _read(model: str, reply: httpx.Response) -> Answer:
    tokens = 0
    try:
        data = reply.json()
        tokens = int((data.get("usage") or {}).get("total_tokens") or 0)
        spend(model, tokens)
        choice = data["choices"][0]
        if choice.get("finish_reason") == "length":
            raise NoAnswerError("the answer was cut off", tokens)
        text = choice["message"]["content"] or ""
        # Some models put ``` around it.
        said = json.loads(text[text.find("{") : text.rfind("}") + 1])
    except (ValueError, LookupError, TypeError, AttributeError):
        raise NoAnswerError("the answer wasn't JSON", tokens) from None
    if not isinstance(said, dict):
        raise NoAnswerError("the answer wasn't an object", tokens)
    return Answer(said, tokens)
