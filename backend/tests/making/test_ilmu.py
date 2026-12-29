"""Talking to ILMU's writing models, without ever reaching them."""

import asyncio
import json
import logging
from collections.abc import Callable
from contextlib import suppress
from typing import Any

import httpx
import pytest

from app.making import ilmu
from app.making.ilmu import Answer, Ilmu, NoAnswerError
from app.making.parts import Used
from app.making.spending import paid_even_if_it_breaks

KEY = "a-very-secret-key"


def said(content: object, *, finish: str = "stop", tokens: object = 120) -> httpx.Response:
    choice = {"message": {"content": content}, "finish_reason": finish}
    return httpx.Response(200, json={"choices": [choice], "usage": {"total_tokens": tokens}})


async def ask(
    answer: Callable[[httpx.Request], httpx.Response], *, key: str = KEY, patience: float = 5
) -> Answer:
    client = Ilmu("https://ai.test/v1/", key, httpx.MockTransport(answer))
    return await client("a-model", "Be kind.", "Hello", most_tokens=50, patience=patience)


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(ilmu, "_PAUSE_SECONDS", 0)


async def test_one_json_object_comes_back() -> None:
    seen: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return said('{"verdict": "fine"}')

    assert await ask(answer) == Answer({"verdict": "fine"}, 120)
    sent = json.loads(seen[0].content)
    assert str(seen[0].url) == "https://ai.test/v1/chat/completions"
    assert seen[0].headers["authorization"] == f"Bearer {KEY}"
    assert (sent["model"], sent["max_tokens"]) == ("a-model", 50)
    assert [it["role"] for it in sent["messages"]] == ["system", "user"]


async def test_some_models_put_something_around_it() -> None:
    answer = await ask(lambda _: said('Here you are:\n```json\n{"a": 1}\n```'))
    assert answer.said == {"a": 1}


@pytest.mark.parametrize("content", ['{"a": 1}', "I can't do that."])
async def test_every_answer_is_on_the_bill_of_its_build(content: str) -> None:
    """Also when the build breaks off, so that nobody gets to add up the answers."""
    used: list[Used] = []

    async def breaks_off() -> None:
        with paid_even_if_it_breaks(used):
            with suppress(NoAnswerError):
                await asyncio.gather(ask(lambda _: said(content)))
            raise RuntimeError

    with pytest.raises(RuntimeError):
        await breaks_off()
    assert used == [Used(models=("a-model",), tokens=120)]


@pytest.mark.parametrize(
    ("content", "finish"),
    [
        ('{"a": 1', "length"),
        ('{"a": 1}', "length"),
        ("I can't do that.", "stop"),
        ("[1, 2]", "stop"),
        ("", "stop"),
        (None, "stop"),
        (7, "stop"),
    ],
)
async def test_an_answer_we_cannot_use_still_costs_tokens(content: Any, finish: str) -> None:
    with pytest.raises(NoAnswerError) as error:
        await ask(lambda _: said(content, finish=finish))
    assert error.value.tokens == 120


@pytest.mark.parametrize(
    "reply",
    [
        httpx.Response(200, text="<html>"),
        httpx.Response(200, json=[]),
        httpx.Response(200, json={"choices": []}),
        httpx.Response(200, json={"choices": [{}], "usage": None}),
        httpx.Response(400, json={"error": f"bad key {KEY}"}),
        httpx.Response(401),
    ],
)
async def test_anything_else_is_no_answer(
    reply: httpx.Response, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    with pytest.raises(NoAnswerError) as error:
        await ask(lambda _: reply)
    assert KEY not in str(error.value)
    assert KEY not in caplog.text


@pytest.mark.parametrize("status", [429, 500, 503])
async def test_when_it_is_busy_we_try_once_more(status: int) -> None:
    replies = [httpx.Response(status), said('{"a": 1}'), said('{"a": 2}')]
    assert (await ask(lambda _: replies.pop(0))).said == {"a": 1}
    assert len(replies) == 1
    with pytest.raises(NoAnswerError, match=str(status)):
        await ask(lambda _: httpx.Response(status))


async def test_no_connection_is_no_answer() -> None:
    def answer(_: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no way there")

    with pytest.raises(NoAnswerError, match="ConnectError"):
        await ask(answer)


async def test_we_do_not_wait_for_ever() -> None:
    async def slow(_: httpx.Request) -> httpx.Response:
        await asyncio.sleep(5)
        return said("{}")

    client = Ilmu("https://ai.test/v1", KEY, httpx.MockTransport(slow))
    used: list[Used] = []
    with pytest.raises(NoAnswerError, match="Timeout") as error, paid_even_if_it_breaks(used):
        await client("a-model", "Be kind.", "Hello" * 80, most_tokens=5, patience=0.01)
    # ILMU doesn't say what it cost, so we count what such an answer costs most of the time.
    assert error.value.tokens == 1_500 + (8 + 400) // 4
    assert used == [Used(models=("a-model",), tokens=error.value.tokens)]


async def test_an_answer_we_stop_waiting_for_still_costs_tokens() -> None:
    async def slow(_: httpx.Request) -> httpx.Response:
        await asyncio.sleep(5)
        return said("{}")

    client = Ilmu("https://ai.test/v1", KEY, httpx.MockTransport(slow))
    used: list[Used] = []
    with pytest.raises(TimeoutError), paid_even_if_it_breaks(used):
        async with asyncio.timeout(0.01):
            await client("a-model", "Be kind.", "Hello", most_tokens=5, patience=5)
    assert [it.tokens for it in used] == [1_500 + 13 // 4]


async def test_without_a_key_nothing_is_sent() -> None:
    with pytest.raises(NoAnswerError, match="key"):
        await ask(lambda _: pytest.fail("It shouldn't be asked"), key="")
