# Phase 1: Family Accounts Implementation Plan

> **For agentic workers:** the lead builds the tasks in order, one at a time (`superpowers:executing-plans`), and ticks each `- [ ]` step when it's finished. Before each task's commit, the `qa` subagent checks the task. Add its result to the QA log at the end of this file.

**Approved:** no

**Goal:** a parent can sign up and add up to 2 children, and each child can enter with a PIN and see their own empty dashboard.

**Architecture:** a React app talks to a FastAPI server, which stores everything in Postgres. The server works out who is asking from two cookies: one links the device to a family, the other says who is using it now, a parent or one child. Every rule about who can see what is enforced on the server.

**Tech stack:** React 19, TypeScript, Vite, Tailwind CSS 4, Motion; Python 3.12+, FastAPI, SQLAlchemy 2, Alembic; Postgres 17; Docker Compose; pytest, Vitest, Playwright. Pin exact versions in Task 1.

**Spec:** [requirements.md](../requirements.md), [design.md](../design.md), and the test steps in [features.json](../features.json)

## Global constraints

- At most 2 children per parent. Years 1–6 only. Curriculum is `cambridge-primary` only.
- PIN: exactly 4 digits. After 5 wrong tries, entry pauses for 1 minute.
- For each child, store only nickname, year, curriculum, avatar, PIN and play results.
- Passwords and PINs are hashed with Argon2id. Cookies are HttpOnly, Secure and SameSite=Lax, and only a hash of each token is stored.
- Every screen follows `design.md`. Only its drawings and colour values come from the mockup, not its code.
- English only. No cut-off text at 390, 768, 1024 and 1440 px.
- Ports: web 8600, API 8601, Postgres 8602, test mailbox 8603.
- Tests use their own database, `learnosaur_test`, never the development one.
- Local commits only.

**My calls, change any you don't like**

- A parent must confirm their email before adding a child.
- The parent area locks after 30 minutes without use. A child stays signed in for 12 hours.
- **Sign out** also unlinks the device, so no child's name stays on a borrowed computer. **Children's area** hands the device over without unlinking it.
- After 10 wrong passwords in 15 minutes for one email, sign-in pauses for 15 minutes.
- Sign-up, the PIN pad and the other screens that weren't in the mockup use the same look. You see the parent screens in Task 7, Step 4, and the PIN pad after Task 8.
- There's no **Make a game** egg on the home screen yet, because a button that does nothing is worse than none. It arrives in Phase 4.

## Review focus

Likely to catch real people out. Each has a test in the task shown.

1. Someone signs up as `Mum@Mail.com ` and signs in as `mum@mail.com`: it's the same account. (Task 2)
2. "Add child" is tapped twice quickly, or in two tabs: never more than 2 children. (Task 4)
3. Both children have the same PIN: each still enters their own area. (Task 5)
4. A child presses Back after the parent hands over the device: no parent page appears. (Task 8)
5. A nickname is long, has an emoji or isn't in English letters: it saves and wraps properly. (Task 7)

## Files

```
docker-compose.yml  Makefile  .env.example
backend/app/main.py config.py db.py
backend/app/accounts/   models, schemas, service, routes, passwords, emails
backend/app/access/     models, service, cookies, deps, routes
backend/app/children/   models, schemas, service, routes
backend/migrations/     backend/tests/
frontend/src/api/       typed calls to the server
frontend/src/features/  accounts/ children/ child-area/
frontend/src/ui/        shared buttons, fields, dinosaurs, nests, theme colours
e2e/                    parent.spec.ts child.spec.ts
```

---

### Task 1: A running skeleton

**Files:** everything at the root, `backend/app/{main,config,db}.py`, `backend/tests/{conftest,test_health}.py`, `frontend/` starter

**Interfaces**
- Produces: `make up`, `make test`, `make lint`, `make e2e`, and `make check` (docs, lint and tests)
- Produces: `get_db() -> AsyncIterator[AsyncSession]`; `settings: Settings`; pytest fixtures `client: AsyncClient`, `db: AsyncSession`

- [ ] **Step 1: Write the failing tests**

```python
async def test_health(client):
    response = await client.get("/api/health")
    assert response.json() == {"status": "ok", "database": "ok"}

async def test_tests_use_their_own_database(db):
    assert await db.scalar(text("select current_database()")) == "learnosaur_test"
```

- [ ] **Step 2:** Run `make test`. Expected: both fail.
- [ ] **Step 3:** Add Docker Compose (web, api, db, mailbox), `GET /api/health`, the fixtures and a one-line web page that shows the health result. The server refuses to start if `SECRET_KEY` or `DATABASE_URL` is missing.
- [ ] **Step 4:** Run `make up && make check`. Expected: all pass, and `http://localhost:8600` shows "ok". Then clone the repo into a temporary folder and run both again: a new session or developer must need nothing else. `make up` creates missing settings from `.env.example` and runs migrations every time.
- [ ] **Step 5:** Put the real commands in `AGENTS.md` and `README.md`. Commit `chore: add running skeleton`.

### Task 2: Sign up and confirm email (ACC-1, ACC-2, SAFE-2, SAFE-3)

**Files:** `backend/app/accounts/*`, first migration, `backend/tests/accounts/test_sign_up.py`

**Interfaces**
- Produces: tables `parents(id, email unique, password_hash, email_verified_at, consent_at, created_at)` and `email_tokens(id, parent_id, purpose, token_hash, expires_at, used_at)`
- Produces: `hash_secret(value: str) -> str`, `verify_secret(value: str, hashed: str) -> bool`, `normalise_email(value: str) -> str`, `send_email(to: str, subject: str, body: str) -> None`
- Produces: `POST /api/auth/sign-up {email, password, consent}` → 201; `POST /api/auth/verify-email {token}` → 204

- [ ] **Step 1: Write the failing tests**

```python
def test_email_is_normalised():
    assert normalise_email(" Mum@Mail.com ") == "mum@mail.com"

async def test_sign_up_needs_consent(client):
    assert (await sign_up(client, consent=False)).status_code == 422

async def test_password_needs_10_characters(client):
    assert (await sign_up(client, password="short-one")).status_code == 422

async def test_password_is_never_stored_readable(client, db):
    await sign_up(client, password="dino-eggs-42")
    assert "dino-eggs-42" not in (await only_parent(db)).password_hash

async def test_same_email_gives_the_same_reply_but_no_second_account(client, db):
    first, second = await sign_up(client), await sign_up(client, email="MUM@mail.com")
    assert first.status_code == second.status_code == 201
    assert await count_parents(db) == 1

async def test_verify_link_works_once_and_expires_after_24_hours(client, clock): ...
```

The last test checks 204 on first use, then 400 on second use, and 400 for a fresh token after 24 hours.

- [ ] **Step 2:** Run `make test`. Expected: the new tests fail.
- [ ] **Step 3:** Implement. For an email already in use, send a "you already have an account" email instead, so strangers can't discover who has an account.
- [ ] **Step 4:** Run `make check`. Expected: pass. Open `http://localhost:8603` and see the email.
- [ ] **Step 5:** Commit `feat: add parent sign-up (ACC-1, ACC-2)`.

### Task 3: Sign in, sign out, reset password, link the device (ACC-2, ACC-9)

**Files:** `backend/app/access/*`, migration, `backend/tests/access/test_sign_in.py`

**Interfaces**
- Consumes: `verify_secret`, `normalise_email`, `email_tokens`
- Produces: tables `devices(id, parent_id, token_hash, last_seen_at)`, `sessions(id, device_id, role, child_id, token_hash, last_used_at, expires_at)`, `sign_in_failures(email, happened_at)`
- Produces: `Actor(role: Literal["guest", "device", "parent", "child"], parent_id: UUID | None, child_id: UUID | None, device_id: UUID | None)`, frozen
- Produces: `current_actor() -> Actor`, `require_parent() -> Actor`, `require_child() -> Actor`, `require_device() -> Actor`, as FastAPI dependencies
- Produces: `POST /api/auth/sign-in`, `/sign-out`, `/forgot-password`, `/reset-password`; `GET /api/me` → `{role, child}`

- [ ] **Step 1: Write the failing tests**

```python
async def test_new_device_is_a_guest(client):
    assert (await client.get("/api/me")).json()["role"] == "guest"

async def test_sign_in_links_the_device(client, parent):
    await sign_in(client, parent)
    assert (await client.get("/api/me")).json()["role"] == "parent"

async def test_parent_area_locks_after_30_minutes(client, parent, clock):
    await sign_in(client, parent)
    clock.move(minutes=31)
    assert (await client.get("/api/me")).json()["role"] == "device"

async def test_sign_out_unlinks_the_device(client, parent):
    await sign_in(client, parent)
    await client.post("/api/auth/sign-out")
    assert (await client.get("/api/me")).json()["role"] == "guest"

async def test_10_wrong_passwords_pause_sign_in(client, parent):
    for _ in range(10):
        assert (await sign_in(client, parent, password="wrong-one!")).status_code == 401
    assert (await sign_in(client, parent)).status_code == 429

async def test_forgot_password_reply_is_the_same_for_unknown_emails(client, parent):
    known, unknown = await forgot(client, parent.email), await forgot(client, "no@one.com")
    assert (known.status_code, known.text) == (unknown.status_code, unknown.text)

async def test_reset_password_signs_out_every_device(client, other_client, parent): ...
```

The last test signs in on both clients, resets the password, and expects both to be `guest`.

- [ ] **Step 2:** Run `make test`. Expected: the new tests fail.
- [ ] **Step 3:** Implement. Reject any changing request whose `Origin` isn't the app's own address.
- [ ] **Step 4:** Run `make check`. Expected: pass. Commit `feat: add sign-in and device linking (ACC-9)`.

### Task 4: Add and manage children (ACC-3, ACC-4, ACC-5, ACC-6, ACC-11, SAFE-1, SAFE-3)

**Files:** `backend/app/children/*`, migration, `backend/tests/children/test_children.py`

**Interfaces**
- Consumes: `require_parent`, `hash_secret`
- Produces: table `children(id, parent_id, nickname, year, curriculum, avatar, pin_hash, wrong_pins, pin_paused_until, created_at)`
- Produces: `GET` and `POST /api/children`; `PATCH` and `DELETE /api/children/{id}`; `PUT /api/children/{id}/pin`; `DELETE /api/account {password}`
- Produces: `ChildOut {id, nickname, year, curriculum, avatar}`. It never includes the PIN.
- Avatars: `rex`, `trike`, `stego`, `bronto`, `ptero`, `ankylo`

- [ ] **Step 1: Write the failing tests**

```python
async def test_two_children_is_the_limit(parent_client):
    codes = [(await add_child(parent_client)).status_code for _ in range(3)]
    assert codes == [201, 201, 409]

async def test_adding_at_the_same_moment_still_stops_at_two(parent_client, db):
    await asyncio.gather(*(add_child(parent_client) for _ in range(5)))
    assert await count_children(db) == 2

@pytest.mark.parametrize("year", [0, 7])
async def test_year_must_be_1_to_6(parent_client, year):
    assert (await add_child(parent_client, year=year)).status_code == 422

@pytest.mark.parametrize("pin", ["123", "12345", "12a4", "١٢٣٤"])
async def test_pin_must_be_4_digits_0_to_9(parent_client, pin):
    assert (await add_child(parent_client, pin=pin)).status_code == 422

async def test_unconfirmed_email_cannot_add_a_child(unverified_client):
    assert (await add_child(unverified_client)).status_code == 403

async def test_another_familys_child_looks_missing(parent_client, other_family_child):
    url = f"/api/children/{other_family_child.id}"
    assert (await parent_client.patch(url, json={"year": 4})).status_code == 404

async def test_deleting_the_account_removes_everything(parent_client, db): ...
```

The last test adds a child, deletes the account with the right password, and expects no rows for that family in any table. A wrong password returns 401 and deletes nothing.

- [ ] **Step 2:** Run `make test`. Expected: the new tests fail.
- [ ] **Step 3:** Implement. Lock the parent's row while counting children, so two requests can't both pass the limit. Nicknames are 1–30 characters after trimming, in any language.
- [ ] **Step 4:** Add `make demo`, safe to run twice: parent `parent@demo.test` with password `demo-parent-1`, and children Aina (Year 3, PIN 1234) and Danish (Year 5, PIN 5678). It refuses to run in production. Any session can then test straight away.
- [ ] **Step 5:** Run `make check`. Expected: pass. Commit `feat: add children (ACC-3 to ACC-6)`.

### Task 5: Enter with a PIN, and lock the parent area (ACC-7, ACC-8, ACC-9, ACC-10, CHILD-1)

**Files:** `backend/app/access/{service,routes}.py`, `backend/tests/access/test_child_entry.py`, `backend/tests/access/test_who_can_do_what.py`

**Interfaces**
- Consumes: `require_device`, `require_child`, `verify_secret`, `children`
- Produces: `GET /api/device/children` → `[{id, nickname, avatar}]`; `POST /api/child-session {child_id, pin}`; `DELETE /api/child-session`; `POST /api/parent-session {password}`; `POST /api/handover`, which ends the parent session and keeps the device linked
- Produces: `GET /api/child/home` → `{nickname, avatar, games: []}`

- [ ] **Step 1: Write the failing tests**

```python
async def test_unlinked_device_shows_no_children(client, family):
    assert (await client.get("/api/device/children")).status_code == 401

async def test_same_pin_opens_the_right_child(device_client, twins_with_pin_1234):
    for child in twins_with_pin_1234:
        await enter(device_client, child, "1234")
        assert (await device_client.get("/api/child/home")).json()["nickname"] == child.nickname

async def test_5_wrong_pins_pause_for_1_minute(device_client, child, clock):
    for _ in range(5):
        assert (await enter(device_client, child, "0000")).status_code == 401
    assert (await enter(device_client, child, child.pin)).status_code == 429
    clock.move(seconds=61)
    assert (await enter(device_client, child, child.pin)).status_code == 200

async def test_entering_as_a_child_ends_the_parent_session(parent_client, child):
    await enter(parent_client, child, child.pin)
    assert (await parent_client.get("/api/children")).status_code == 403

async def test_child_needs_the_parents_password_to_leave(child_client, parent):
    assert (await to_parent(child_client, "wrong-one!")).status_code == 401
    assert (await to_parent(child_client, parent.password)).status_code == 200
```

`test_who_can_do_what.py` holds a table of every route and the result for guest, device, child, parent and another family's parent. It fails if a route exists that isn't in the table, so nobody can add an unprotected one by accident.

- [ ] **Step 2:** Run `make test`. Expected: the new tests fail.
- [ ] **Step 3:** Implement. Wrong passwords here count towards the same limit as sign-in.
- [ ] **Step 4:** Run `make check`. Expected: pass. Commit `feat: add child PIN entry (ACC-7 to ACC-10)`.

### Task 6: Parent account screens (ACC-1, ACC-2)

**Files:** `frontend/src/api/`, `frontend/src/ui/`, `frontend/src/features/accounts/`, tests beside each file

**Interfaces**
- Consumes: the routes from Tasks 2 and 3; colours, type and controls from `docs/design.md`
- Produces: `api<T>(path: string, options?: RequestInit): Promise<T>`, which throws `ApiError {status, message}`; `useMe(): {role, child}`; `<Button>`, `<Field>`, `<Land>` (a section with a curved top edge), and the design colours as Tailwind theme values

- [ ] **Step 1:** Write failing Vitest tests: consent must be ticked before **Create account** works; a server error appears beside the form in plain words; what the parent typed is still there after an error; the button can't be pressed twice while saving.
- [ ] **Step 2:** Build the sign-up, check-your-email, sign-in, forgot-password and reset-password screens. Serve Bagel Fat One and Andika from the app itself (`@fontsource/bagel-fat-one`, `@fontsource/andika`).
- [ ] **Step 3:** Run `make check`. Expected: pass. Commit `feat: add account screens`.

### Task 7: Parent's children screens (ACC-3 to ACC-6, ACC-11)

**Files:** `frontend/src/features/children/`, tests beside each file

**Interfaces**
- Consumes: `api`, `useMe`, the routes from Task 4
- Produces: `<Avatar name>` for all six dinosaurs, and `<Nest>`
- Produces: `/parent` with a nest for each child, as in the mockup's home screen, **Add a child**, edit, new PIN, delete, **Children's area** and **Sign out**

- [ ] **Step 1:** Write failing Vitest tests: **Add a child** disappears at 2 children; deleting asks first and names the child; the nicknames `Muhammad Danish Hakimi bin Azl`, `小明🦖` and `عائشة` all show in full.
- [ ] **Step 2:** Bring over the mockup's `trike` and `rex`. Draw `stego`, `bronto`, `ptero` and `ankylo` in the same style.
- [ ] **Step 3:** Build the screens, including one for deleting the account. Run `make check`. Expected: pass. Commit `feat: add children screens`.
- [ ] **Step 4:** Show the owner the account screens, the home screen and the four new dinosaurs. Fix what they ask for before Task 8.

### Task 8: The child's area (ACC-7 to ACC-10, CHILD-1, CHILD-5)

**Files:** `frontend/src/features/child-area/`, tests beside each file

**Interfaces**
- Consumes: `api`, `useMe`, `<Avatar>`, `<Nest>`, the routes from Task 5
- Produces: `/play` with "Who's playing?", a PIN pad, the dashboard, and **For parents**, which asks for the password

- [ ] **Step 1:** Write failing Vitest tests: a guest device shows a "Ask your parent to sign in" page with no names; a wrong PIN says "Not quite. Try again." and clears the pad; a pause shows a countdown; the PIN pad works with a keyboard; after entering as a child, `/parent` shows the password page, and so does pressing Back.
- [ ] **Step 2:** Build the screens. PIN keys are at least 64 px. Server replies with family data are sent with `Cache-Control: no-store`. The empty dashboard says "No games yet. Your parent can make one for you."
- [ ] **Step 3:** Run `make check`. Expected: pass. Commit `feat: add child's area (CHILD-1)`.

### Task 9: Install, offline and full journeys (QUAL-1, QUAL-3, QUAL-5)

**Files:** `frontend/public/manifest.webmanifest`, service worker, `e2e/parent.spec.ts`, `e2e/child.spec.ts`

**Interfaces**
- Consumes: everything above

- [ ] **Step 1:** Write failing Playwright tests:
  - `parent.spec.ts`: sign up, confirm by email, add two children, change a year, reset a PIN, delete a child, sign out.
  - `child.spec.ts`: enter with a PIN, see the dashboard, fail to reach the parent area, press Back, then go offline and see the friendly message.
  - Both run at 390 and 1440 px. A shared check fails if any text is cut off or overlaps at 390, 768, 1024 or 1440 px.
- [ ] **Step 2:** Add the manifest, icons and service worker. It stores the app's own files only, never family data.
- [ ] **Step 3:** Run `make check && make e2e`. Expected: all pass, coverage at least 80%.
- [ ] **Step 4:** Install the PWA on a phone-sized screen and take screenshots of every page.
- [ ] **Step 5:** QA runs the test steps for every Phase 1 entry in `docs/features.json`. Set `"passes": true` only for those that pass. Update `docs/progress.md`. Commit `feat: add PWA install and full journeys`.

---

## How you'll test this phase

1. Open `http://localhost:8600` and sign up. The confirmation email appears at `http://localhost:8603`.
2. Add two children with different years, and try to add a third.
3. Tap **Children's area** and enter as one child.
4. As the child, try to get into the parent area.
5. Enter a wrong PIN 5 times.
6. Sign out, and check that no names are left on the screen.

## QA log

Used at the end of the phase to decide whether QA is worth its cost (D-16).

| Task | Rounds | Real bugs found | Tokens used by QA |
|---|---|---|---|
