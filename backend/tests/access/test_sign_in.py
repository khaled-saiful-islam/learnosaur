import asyncio
from collections.abc import AsyncIterator, Callable
from datetime import timedelta
from unittest.mock import Mock

import pytest
from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.access import service
from app.access.models import Device, Session, SignInFailure
from app.accounts.passwords import verify_secret
from tests.conftest import Clock
from tests.helpers import (
    PASSWORD,
    Family,
    enter,
    finish_first,
    hand_over,
    new_kid,
    role,
    sign_in,
    sign_up,
)


async def test_new_device_is_a_guest(client: AsyncClient) -> None:
    assert (await client.get("/api/me")).json() == {"role": "guest", "child": None}


async def test_sign_in_links_the_device(client: AsyncClient, parent: Family) -> None:
    assert (await sign_in(client, parent)).status_code == 200
    assert await role(client) == "parent"


async def test_email_can_be_typed_with_capitals(client: AsyncClient, parent: Family) -> None:
    assert (await sign_in(client, parent, email=f" {parent.email.upper()} ")).status_code == 200


async def test_signing_up_signs_in(client: AsyncClient) -> None:
    await sign_up(client)
    assert await role(client) == "parent"


async def test_signing_in_on_one_device_leaves_others_alone(
    client: AsyncClient, other_client: AsyncClient, parent: Family
) -> None:
    await sign_in(client, parent)
    assert await role(other_client) == "guest"


@pytest.mark.parametrize(("seconds", "expected"), [(29 * 60 + 59, "parent"), (30 * 60, "device")])
async def test_parent_area_locks_after_30_minutes_without_use(
    client: AsyncClient, parent: Family, clock: Clock, seconds: int, expected: str
) -> None:
    await sign_in(client, parent)
    clock.move(seconds=seconds)
    assert await role(client) == expected


async def test_every_use_starts_the_30_minutes_again(
    client: AsyncClient, parent: Family, clock: Clock
) -> None:
    await sign_in(client, parent)
    for seconds in (59, 29 * 60 + 30, 29 * 60 + 59):
        clock.move(seconds=seconds)
        assert await role(client) == "parent"


async def test_signing_out_in_another_tab_at_the_same_moment(
    client: AsyncClient, parent: Family, clock: Clock, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The other tab signs out after this request found the session, but before it was extended."""
    await sign_in(client, parent)
    clock.move(minutes=2)
    keep_open = service.keep_parent_area_open

    async def sign_out_first(db: AsyncSession, session: Session) -> bool:
        await hand_over(client)
        return await keep_open(db, session)

    monkeypatch.setattr(service, "keep_parent_area_open", sign_out_first)
    reply = await client.get("/api/me")
    assert (reply.status_code, reply.json()["role"]) == (200, "device")


async def test_a_parents_open_tab_never_extends_the_next_persons_session(
    client: AsyncClient, parent: Family, clock: Clock, db: AsyncSession
) -> None:
    await sign_in(client, parent)
    old = await db.scalar(select(Session))
    assert old is not None
    ends = clock.now() + timedelta(minutes=5)
    await db.execute(update(Session).values(token_hash="next-person", expires_at=ends))
    await db.commit()
    parents = Session(device_id=old.device_id, role="parent", token_hash="the-parents")
    assert not await service.keep_parent_area_open(db, parents)
    assert await db.scalar(select(Session.expires_at)) == ends


async def test_device_link_ends_after_a_year(
    client: AsyncClient, parent: Family, clock: Clock
) -> None:
    await sign_in(client, parent)
    clock.move(days=366)
    assert await role(client) == "guest"


async def test_after_signing_out_the_children_can_still_enter(
    client: AsyncClient, parent: Family
) -> None:
    await sign_in(client, parent)
    kid = await new_kid(client)
    assert (await client.post("/api/auth/sign-out")).status_code == 204
    assert "learnosaur_page" in client.cookies
    assert await role(client) == "device", "the parent's old key must not work"
    assert (await enter(client, kid)).status_code == 200
    assert await role(client) == "child"


async def test_signing_out_twice_is_fine(client: AsyncClient, parent: Family) -> None:
    await sign_in(client, parent)
    for _ in range(2):
        assert (await client.post("/api/auth/sign-out")).status_code == 204


async def test_a_parents_late_sign_out_does_not_send_out_the_child(
    client: AsyncClient, parent: Family
) -> None:
    await sign_in(client, parent)
    kid = await new_kid(client)
    await enter(client, kid)
    await client.post("/api/auth/sign-out")
    assert await role(client) == "child"


async def test_a_forgotten_device_knows_nobody(
    client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    await sign_in(client, parent)
    kid = await new_kid(client)
    copied = dict(client.cookies)
    assert (await client.delete("/api/device")).status_code == 204
    assert not client.cookies
    client.cookies.update(copied)
    assert await role(client) == "guest", "an old copy of the cookies must not work"
    assert (await enter(client, kid)).status_code == 401
    assert (await db.scalars(select(Device))).all() == []


async def test_forgetting_one_device_leaves_the_familys_others_alone(
    client: AsyncClient, other_client: AsyncClient, parent: Family
) -> None:
    await sign_in(client, parent)
    await sign_in(other_client, parent)
    await client.delete("/api/device")
    assert await role(other_client) == "parent"


async def test_signing_in_again_does_not_pile_up_devices(
    client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    for _ in range(3):
        await sign_in(client, parent)
    assert len((await db.scalars(select(Device))).all()) == 1


async def test_a_parent_who_leaves_while_signing_in_again_still_has_the_nests(
    client: AsyncClient, parent: Family, clock: Clock
) -> None:
    """The browser never got the reply, so it has only what it had before."""
    await sign_in(client, parent)
    kid = await new_kid(client)
    await client.post("/api/auth/sign-out")
    before = dict(client.cookies)
    clock.move(days=300)
    await sign_in(client, parent)
    client.cookies.clear()
    client.cookies.update(before)
    assert await role(client) == "device"
    assert (await enter(client, kid)).status_code == 200
    clock.move(days=300)
    assert await role(client) != "guest", "the year begins again with each sign-in"


async def test_signing_in_says_if_the_device_belonged_to_somebody_else(
    client: AsyncClient, parent: Family, other_parent: Family
) -> None:
    """The page then forgets what the family before was still writing (D-31)."""
    said = [
        (await sign_in(client, who)).json()["is_new_here"]
        for who in (parent, parent, other_parent, parent)
    ]
    assert said == [True, False, True, True]


async def test_another_family_signing_in_takes_the_device_over(
    client: AsyncClient, other_client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    await sign_in(client, parent)
    kid = await new_kid(client)
    before = dict(client.cookies)
    assert (await sign_up(client, email="dad@mail.com")).is_success
    assert (await enter(client, kid)).status_code == 404, "that family has no children yet"
    other_client.cookies.update(before)
    assert await role(other_client) == "guest"
    assert len((await db.scalars(select(Device))).all()) == 1


async def test_wrong_password_and_unknown_email_get_the_same_reply(
    client: AsyncClient, parent: Family
) -> None:
    wrong = await sign_in(client, parent, password="wrong-one!")
    unknown = await sign_in(client, parent, email="no@one.com")
    assert wrong.status_code == 401
    assert (wrong.status_code, wrong.text) == (unknown.status_code, unknown.text)


async def test_an_unknown_email_takes_as_much_work_as_a_real_one(
    client: AsyncClient, parent: Family, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Otherwise the time a reply takes would show which emails have accounts."""
    check = Mock(wraps=verify_secret)
    monkeypatch.setattr(service, "verify_secret", check)
    await sign_in(client, parent, password="wrong-one!")
    await sign_in(client, parent, email="no@one.com")
    real, made_up = (call.args[1].split("$")[:4] for call in check.call_args_list)
    assert real == made_up


@pytest.mark.parametrize("email", ["mum@mail.com", "no@one.com"])
@pytest.mark.parametrize("first_try", [0, 14 * 60 + 50], ids=["quickly", "slowly"])
async def test_10_wrong_passwords_pause_sign_in_for_15_minutes(
    client: AsyncClient, parent: Family, clock: Clock, email: str, first_try: int
) -> None:
    """However the 10 tries were spread out, the pause starts at the last one."""
    assert (await sign_in(client, parent, email=email, password="wrong!")).status_code == 401
    clock.move(seconds=first_try)
    for _ in range(9):
        assert (await sign_in(client, parent, email=email, password="wrong!")).status_code == 401
    clock.move(minutes=14, seconds=59)
    assert (await sign_in(client, parent, email=email)).status_code == 429
    clock.move(seconds=1)
    expected = 200 if email == parent.email else 401
    assert (await sign_in(client, parent, email=email)).status_code == expected


async def test_someone_elses_mistake_does_not_end_a_pause_early(
    client: AsyncClient, parent: Family, clock: Clock
) -> None:
    """Old tries are tidied away on every mistake, but not while a pause still depends on them."""
    await sign_in(client, parent, password="wrong!")
    clock.move(minutes=14)
    for _ in range(9):
        await sign_in(client, parent, password="wrong!")
    clock.move(minutes=14)
    await sign_in(client, parent, email="no@one.com")
    assert (await sign_in(client, parent)).status_code == 429


async def test_after_a_pause_there_are_10_new_tries(
    client: AsyncClient, parent: Family, clock: Clock
) -> None:
    for _ in range(2):
        for _ in range(10):
            assert (await sign_in(client, parent, password="wrong!")).status_code == 401
        assert (await sign_in(client, parent)).status_code == 429
        clock.move(minutes=15)


async def test_mistakes_far_apart_do_not_pause_sign_in(
    client: AsyncClient, parent: Family, clock: Clock
) -> None:
    for _ in range(12):
        assert (await sign_in(client, parent, password="wrong!")).status_code == 401
        clock.move(minutes=2)


async def test_emails_and_passwords_are_not_logged(
    client: AsyncClient, parent: Family, server_log: Callable[[], str]
) -> None:
    await sign_up(client, email="new@mail.com")
    await sign_up(client, email="new@mail.com")
    await sign_in(client, parent)
    for _ in range(11):
        await sign_in(client, parent, password="wrong-one!")
    logged = server_log()
    for secret in ("new@mail.com", parent.email, parent.password, "wrong-one!"):
        assert secret not in logged


async def test_the_pause_does_not_affect_another_family(
    client: AsyncClient, parent: Family, other_parent: Family
) -> None:
    for _ in range(11):
        await sign_in(client, parent, password="wrong!")
    assert (await sign_in(client, other_parent)).status_code == 200


async def test_many_guesses_at_once_still_stop_at_10(client: AsyncClient, parent: Family) -> None:
    replies = await asyncio.gather(
        *(sign_in(client, parent, password=f"guess-{i}") for i in range(14))
    )
    codes = [reply.status_code for reply in replies]
    assert codes.count(401) == 10
    assert codes.count(429) == 4


async def test_a_right_password_clears_earlier_mistakes(
    client: AsyncClient, parent: Family
) -> None:
    for _ in range(2):
        for _ in range(9):
            await sign_in(client, parent, password="wrong!")
        assert (await sign_in(client, parent)).status_code == 200


async def test_only_hashes_of_tokens_are_stored(
    client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    await sign_in(client, parent)
    stored = {
        *(await db.scalars(select(Device.token_hash))),
        *(await db.scalars(select(Session.token_hash))),
    }
    assert len(stored) == 2
    assert stored.isdisjoint(client.cookies.values())


async def test_cookies_cannot_be_read_by_scripts_or_sent_from_other_sites(
    client: AsyncClient, parent: Family
) -> None:
    cookies = (await sign_in(client, parent)).headers.get_list("set-cookie")
    assert len(cookies) == 2
    for cookie in cookies:
        assert all(part in cookie for part in ("HttpOnly", "Secure", "SameSite=lax", "Path=/"))


async def test_neither_half_of_the_parents_key_works_alone(
    client: AsyncClient, parent: Family
) -> None:
    await sign_in(client, parent)
    halves = {name: client.cookies[name] for name in ("learnosaur_session", "learnosaur_page")}
    for missing in halves:
        client.cookies.delete(missing)
        assert await role(client) == "device"
        client.cookies.set(missing, halves[missing], domain="test.local")
        assert await role(client) == "parent"


async def test_a_half_from_an_earlier_visit_does_not_fit(
    client: AsyncClient, parent: Family
) -> None:
    await sign_in(client, parent)
    old_half = client.cookies["learnosaur_page"]
    await sign_in(client, parent)
    client.cookies.set("learnosaur_page", old_half, domain="test.local")
    assert await role(client) == "device"


async def test_made_up_cookies_do_not_work(client: AsyncClient) -> None:
    client.cookies.set("learnosaur_device", "guess")
    client.cookies.set("learnosaur_session", "guess")
    assert await role(client) == "guest"


async def test_a_session_does_not_work_on_another_device(
    client: AsyncClient, other_client: AsyncClient, parent: Family, other_parent: Family
) -> None:
    await sign_in(client, parent)
    await sign_in(other_client, other_parent)
    for name in ("learnosaur_session", "learnosaur_page"):
        client.cookies.set(name, other_client.cookies[name], domain="test.local")
    assert await role(client) == "device"


@pytest.mark.parametrize("origin", ["https://evil.test", "null", "https://test.evil.test"])
async def test_changes_from_another_site_are_refused(
    client: AsyncClient, parent: Family, origin: str
) -> None:
    await sign_in(client, parent)
    reply = await client.post("/api/auth/sign-out", headers={"Origin": origin})
    assert reply.status_code == 403
    assert await role(client) == "parent"


async def test_changes_from_our_own_site_are_accepted(client: AsyncClient) -> None:
    reply = await client.post("/api/auth/sign-out", headers={"Origin": "https://test"})
    assert reply.status_code == 204


async def test_replies_are_never_kept_by_the_browser(client: AsyncClient) -> None:
    assert (await client.get("/api/me")).headers["cache-control"] == "no-store"


@pytest.mark.parametrize("password", [PASSWORD, "wrong!"])
async def test_old_mistakes_are_not_kept(
    client: AsyncClient, parent: Family, clock: Clock, db: AsyncSession, password: str
) -> None:
    """An email typed by mistake may be a stranger's, so it goes at the next sign-in by anyone."""
    await sign_in(client, parent, email="typo@one.com")
    clock.move(minutes=31)
    await sign_in(client, parent, password=password)
    assert "typo@one.com" not in (await db.scalars(select(SignInFailure.email))).all()


async def test_signing_in_while_the_account_is_being_deleted(
    client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    await db.delete(await service.check_password(db, parent.email, PASSWORD))
    await db.flush()
    assert (await finish_first(db, sign_in(client, parent))).status_code == 401


async def test_a_very_long_password_is_refused_before_any_work(
    client: AsyncClient, parent: Family
) -> None:
    assert (await sign_in(client, parent, password="x" * 129)).status_code == 422


@pytest.mark.parametrize("path", ["/api/auth/sign-in", "/api/auth/sign-up"])
async def test_a_huge_request_is_refused(client: AsyncClient, path: str) -> None:
    reply = await client.post(path, json={"email": "x" * 200_000})
    assert reply.status_code == 413


async def test_a_request_that_hides_its_size_is_refused(client: AsyncClient) -> None:
    async def pieces() -> AsyncIterator[bytes]:
        yield b"{}"

    assert (await client.post("/api/auth/sign-in", content=pieces())).status_code == 411
