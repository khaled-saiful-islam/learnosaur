# Phase 1: Family Accounts Implementation Plan

> **For agentic workers:** the lead builds the tasks in order, one at a time (`superpowers:executing-plans`), and ticks each `- [ ]` step when it's finished. Before each task's commit, the `qa` subagent checks the task. Add its result to the log at the end of this file.

**Approved:** yes, 2026-12-27

**Goal:** a parent can sign up and add up to 2 children, and each child can enter with a PIN and see their own empty dashboard.

**Architecture:** a React app talks to a FastAPI server, which stores everything in Postgres. The server works out who is asking from two cookies: one links the device to a family, the other says who is using it now, a parent or one child. Every rule about who can see what is enforced on the server.

**Tech stack:** React 19, TypeScript 6 (the lint tools don't support 7 yet), Vite, Tailwind CSS 4, Motion; Python 3.12+, FastAPI, SQLAlchemy 2, Alembic; Postgres 17; Docker Compose; pytest, Vitest, Playwright. Pin exact versions in Task 1.

**Spec:** [requirements.md](../requirements.md), [design.md](../design.md), and the test steps in [features.json](../features.json)

## Global constraints

- At most 2 children per parent. Years 1–6 only. Curriculum is `cambridge-primary` only.
- PIN: exactly 4 digits. After 5 wrong tries, entry pauses for 1 minute.
- For each child, store only nickname, year, curriculum, avatar, PIN and play results.
- Passwords and PINs are hashed with Argon2id. Cookies are HttpOnly, Secure and SameSite=Lax, and only a hash of each token is stored.
- Every screen follows `design.md`. Only its drawings and colour values come from the mockup, not its code.
- English only. No cut-off text at 390, 768, 1024 and 1440 px.
- Ports, chosen by the owner: web 1001, API 1002, Postgres 1003. They're set in `.env.example`.
- Tests use their own database, `learnosaur_test`, never the development one.
- Local commits only.

**Choices the owner approved**

- The app sends no emails yet. The email check and password reset wait until Phase 7 (D-18).
- The parent area locks after 30 minutes without use. A child stays signed in for 12 hours.
- **Sign out** also unlinks the device, so no child's name stays on a borrowed computer. **Children's area** hands the device over without unlinking it.
- A parent's password needs at least 8 characters.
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
backend/app/accounts/   models, schemas, service, routes, passwords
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

- [x] **Step 1: Write the failing tests**

```python
async def test_health(client):
    response = await client.get("/api/health")
    assert response.json() == {"status": "ok", "database": "ok"}

async def test_tests_use_their_own_database(db):
    assert await db.scalar(text("select current_database()")) == "learnosaur_test"
```

- [x] **Step 2:** Run `make test`. Expected: both fail.
- [x] **Step 3:** Add Docker Compose (web, api, db), `GET /api/health`, the fixtures and a one-line web page that shows the health result. The server refuses to start if `SECRET_KEY` or `DATABASE_URL` is missing.
- [x] **Step 4:** Run `make up && make check`. Expected: all pass, and `http://localhost:1001` shows "ok". Then clone the repo into a temporary folder and run both again: a new session or developer must need nothing else. `make up` creates missing settings from `.env.example` and runs migrations every time.
- [x] **Step 5:** Put the real commands in `AGENTS.md` and `README.md`. Commit `chore: add running skeleton`.

### Task 2: Sign up (ACC-1, SAFE-2, SAFE-3)

**Files:** `backend/app/accounts/*`, first migration, `backend/tests/accounts/test_sign_up.py`

**Interfaces**
- Produces: table `parents(id, email unique, password_hash, consent_at, created_at)`
- Produces: `hash_secret(value: str) -> str`, `verify_secret(value: str, hashed: str) -> bool`, `normalise_email(value: str) -> str`
- Produces: `POST /api/auth/sign-up {email, password, consent}` → 201, or 409 if the email already has an account

- [x] **Step 1: Write the failing tests**

```python
def test_email_is_normalised():
    assert normalise_email(" Mum@Mail.com ") == "mum@mail.com"

async def test_sign_up_needs_consent(client):
    assert (await sign_up(client, consent=False)).status_code == 422

async def test_password_needs_8_characters(client):
    assert (await sign_up(client, password="too-few")).status_code == 422

async def test_password_is_never_stored_readable(client, db):
    await sign_up(client, password="dino-eggs-42")
    assert "dino-eggs-42" not in (await only_parent(db)).password_hash

async def test_same_email_cannot_have_a_second_account(client, db):
    first, second = await sign_up(client), await sign_up(client, email="MUM@mail.com")
    assert (first.status_code, second.status_code) == (201, 409)
    assert await count_parents(db) == 1

async def test_signing_up_twice_at_the_same_moment_makes_one_account(client, db): ...
```

- [x] **Step 2:** Run `make test`. Expected: the new tests fail.
- [x] **Step 3:** Implement. For an email already in use, say "This email already has an account. Sign in instead." Without emails there's no private way to say it. Look at this again in Phase 7.
- [x] **Step 4:** Run `make check`. Expected: pass. Commit `feat: add parent sign-up (ACC-1)`.

### Task 3: Sign in, sign out, link the device (ACC-9)

**Files:** `backend/app/access/*`, migration, `backend/tests/access/test_sign_in.py`

**Interfaces**
- Consumes: `verify_secret`, `Email`, the sign-up route
- Produces: tables `devices(id, parent_id, token_hash, expires_at)`, `sessions(device_id, role, token_hash, expires_at)` with one row per device, so a new person always replaces the last, and `sign_in_failures(email, happened_at)`. Task 5 adds `child_id`.
- Produces: `Actor(role: Literal["device", "parent", "child"], parent_id: UUID, device_id: UUID)`, frozen. A guest is `None`.
- Produces: `current_actor() -> Actor | None`, `require_parent() -> Actor`, `require_child() -> Actor`, `require_device() -> Actor`, as FastAPI dependencies
- Produces: `POST /api/auth/sign-in`, `/sign-out`; `GET /api/me` → `{role, child}`. Signing up also signs the parent in.

- [x] **Step 1: Write the failing tests**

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

async def test_wrong_password_and_unknown_email_get_the_same_reply(client, parent):
    wrong = await sign_in(client, parent, password="wrong-one!")
    unknown = await sign_in(client, parent, email="no@one.com")
    assert (wrong.status_code, wrong.text) == (unknown.status_code, unknown.text)

async def test_signing_up_signs_in(client):
    await sign_up(client)
    assert (await client.get("/api/me")).json()["role"] == "parent"
```

- [x] **Step 2:** Run `make test`. Expected: the new tests fail.
- [x] **Step 3:** Implement. Reject any changing request whose `Origin` isn't the app's own address.
- [x] **Step 4:** Run `make check`. Expected: pass. Commit `feat: add sign-in and device linking (ACC-9)`.

### Task 4: Add and manage children (ACC-3, ACC-4, ACC-5, ACC-6, ACC-11, SAFE-1, SAFE-3)

**Files:** `backend/app/children/*`, `backend/app/accounts/*` (deleting the account), `backend/app/tools/demo.py`, migration, `backend/tests/children/*`

**Interfaces**
- Consumes: `require_parent`, `hash_secret`
- Produces: table `children(id, parent_id, nickname, year, curriculum, avatar, pin_hash, wrong_pins, pin_paused_until, created_at)`
- Produces: `GET` and `POST /api/children`; `PATCH` and `DELETE /api/children/{id}`; `PUT /api/children/{id}/pin`; `DELETE /api/account {password}`
- Produces: `ChildOut {id, nickname, year, curriculum, avatar}`. It never includes the PIN.
- Avatars: `rex`, `trike`, `stego`, `bronto`, `ptero`, `ankylo`

- [x] **Step 1: Write the failing tests**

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

async def test_another_familys_child_looks_missing(parent_client, other_family_child):
    url = f"/api/children/{other_family_child.id}"
    assert (await parent_client.patch(url, json={"year": 4})).status_code == 404

async def test_deleting_the_account_removes_everything(parent_client, db): ...
```

The last test adds a child, deletes the account with the right password, and expects no rows for that family in any table. A wrong password returns 401 and deletes nothing.

- [x] **Step 2:** Run `make test`. Expected: the new tests fail.
- [x] **Step 3:** Implement. Lock the parent's row while counting children, so two requests can't both pass the limit. Nicknames are 1–30 characters after trimming, in any language.
- [x] **Step 4:** Add `make demo`, safe to run twice: parent `parent@demo.test` with password `demo1234`, and children Aina (Year 3, PIN 1234) and Danish (Year 5, PIN 5678). It refuses to run in production. Any session can then test straight away.
- [x] **Step 5:** Run `make check`. Expected: pass. Commit `feat: add children (ACC-3 to ACC-6)`.

### Task 5: Enter with a PIN, and lock the parent area (ACC-7, ACC-8, ACC-9, ACC-10, CHILD-1)

**Files:** `backend/app/access/{pins,service,routes,deps}.py`, `backend/app/child_area/routes.py`, migration, `backend/tests/access/test_child_entry.py`, `backend/tests/access/test_who_can_do_what.py`

**Interfaces**
- Consumes: `require_device`, `require_child`, `verify_secret`, `children`
- Produces: `GET /api/device/children` → `[{id, nickname, avatar}]`; `POST /api/child-session {child_id, pin}`; `DELETE /api/child-session`; `POST /api/parent-session {password}`; `POST /api/handover`, which ends the parent session and keeps the device linked. Those that change something answer 204.
- Produces: `/api/me` also gives the child's `{id, nickname, avatar}` while a child is using the device
- Produces: `GET /api/child/home` → `{nickname, avatar, games: []}`

- [x] **Step 1: Write the failing tests**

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
    assert (await enter(device_client, child, child.pin)).status_code == 204

async def test_entering_as_a_child_ends_the_parent_session(parent_client, child):
    await enter(parent_client, child, child.pin)
    assert (await parent_client.get("/api/children")).status_code == 403

async def test_child_needs_the_parents_password_to_leave(child_client, parent):
    assert (await to_parent(child_client, "wrong-one!")).status_code == 401
    assert (await to_parent(child_client, parent.password)).status_code == 204
```

`test_who_can_do_what.py` holds a table of every route and the result for guest, device, child, parent and another family's parent. It fails if a route exists that isn't in the table, so nobody can add an unprotected one by accident.

- [x] **Step 2:** Run `make test`. Expected: the new tests fail.
- [x] **Step 3:** Implement. Wrong passwords here count towards the same limit as sign-in.
- [x] **Step 4:** Run `make check`. Expected: pass. Commit `feat: add child PIN entry (ACC-7 to ACC-10)`.

### Task 6: Parent account screens (ACC-1)

**Files:** `frontend/src/api/`, `frontend/src/ui/`, `frontend/src/features/accounts/`, tests beside each file; `e2e/account.spec.ts`, `e2e/looks.ts`

**Interfaces**
- Consumes: the routes from Tasks 2 and 3; colours, type and controls from `docs/design.md`
- Produces: `api<T>(path: string, options?: RequestInit): Promise<T>`, which throws `ApiError {status, message}`; `useMe(): {role, child}`; `<Logo>`, `<Button>`, `<Field>`, `<Land>` (a section with a curved top edge), and the design colours as Tailwind theme values
- Produces: `useRefreshMe()`, to call after signing in or out; `useSave()`, which sends something once at a time and keeps the error; `usePath`, `<Link>` and `<Redirect>` in `ui/route.tsx`, because a few pages don't need a routing library; `<Nest>`, `<Trike>` and `<Scenery>` in `ui/art/`; `expectNothingCutOff(page)` for browser tests
- `/parent` only says the parent is signed in, until Task 7 builds it

- [x] **Step 1:** Write failing Vitest tests: consent must be ticked before **Create account** works; a server error appears beside the form in plain words; what the parent typed is still there after an error; the button can't be pressed twice while saving.
- [x] **Step 2:** Build the sign-up and sign-in screens. Serve Bagel Fat One and Andika from the app itself (`@fontsource/bagel-fat-one`, `@fontsource/andika`).
- [x] **Step 3:** Run `make check`. Expected: pass. Commit `feat: add account screens`.

### Task 7: Parent's children screens (ACC-3 to ACC-6, ACC-11)

**Files:** `frontend/src/features/children/`, tests beside each file

**Interfaces**
- Consumes: `api`, `useMe`, the routes from Task 4
- Produces: `<Avatar name>` for all six dinosaurs, and `<Nest>`
- Produces: `/parent` with a nest for each child, as in the mockup's home screen, **Add a child**, edit, new PIN, delete, **Children's area** and **Sign out**

- [x] **Step 1:** Write failing Vitest tests: after signing out in one tab, another tab stops showing names as soon as it's looked at again (ACC-9); **Add a child** disappears at 2 children; deleting asks first and names the child; the nicknames `Muhammad Danish Hakimi bin Azl`, `小明🦖` and `عائشة` all show in full.
- [x] **Step 2:** Bring over the mockup's `trike` and `rex`. Draw `stego`, `bronto`, `ptero` and `ankylo` in the same style.
- [x] **Step 3:** Build the screens, including one for deleting the account. Run `make check`. Expected: pass. Commit `feat: add children screens`.
- [x] **Step 4:** Show the owner the account screens, the home screen and the four new dinosaurs. On 2026-12-27 the owner asked for Tasks 7 and 8 together, so this happens after Task 8.

### Task 8: The child's area (ACC-7 to ACC-10, CHILD-1, CHILD-5)

**Files:** `frontend/src/features/child-area/`, tests beside each file

**Interfaces**
- Consumes: `api`, `useMe`, `<Avatar>`, `<Nest>`, the routes from Task 5
- Produces: `/play` with "Who's playing?", a PIN pad, the dashboard, and **For parents**, which asks for the password
- Produces: `/play` as the start page of a family's device. The password page is `/parent` itself, seen by anyone who isn't signed in as the parent there.
- Produces: `goBack(path)` and `useStep()` in `ui/route.tsx`, so the device's own Back button leads from the PIN to "Who's playing?"; `useGuarded`, to load something only this person may see
- Produces: `PasswordField`, for every place that asks for the parent's password. It accepts only what someone typed or pasted (D-20)
- Changed in the API from Task 5: the 5th wrong PIN, and any try during a pause, send `Retry-After` with the seconds left, so the countdown is right on every device

- [x] **Step 1:** Write failing Vitest tests: a guest device shows a "Ask your parent to sign in" page with no names; a wrong PIN says "Not quite. Try again." and clears the pad; a pause shows a countdown; the PIN pad works with a keyboard; after entering as a child, `/parent` shows the password page, and so does pressing Back.
- [x] **Step 2:** Build the screens. PIN keys are at least 64 px. Server replies with family data are sent with `Cache-Control: no-store`. The empty dashboard says "No games yet. Your parent can make one for you."
- [x] **Step 3:** Run `make check`. Expected: pass. Commit `feat: add child's area (CHILD-1)`.
- [x] **Step 4:** Show the owner the screens. The first code review was going to be here. On 2026-12-27 the owner moved it to after Task 9 (D-19).

### Task 9: Install, offline and full journeys (QUAL-1, QUAL-3, QUAL-5)

**Files:** `frontend/public/` (`manifest.webmanifest`, `sw.js`, `icons/`, `offline/`), `frontend/src/offline/`, `e2e/journeys.spec.ts`, `e2e/offline.spec.ts`, `e2e/make-icons.ts`

**Interfaces**
- Consumes: everything above

- [x] **Step 1:** Write failing Playwright tests, both in `journeys.spec.ts` because they share their steps:
  - A parent: sign up, add two children, change a year, reset a PIN, delete a child, sign out.
  - A child: enter with a PIN, see the dashboard, fail to reach the parent area, press Back, then go offline and see the friendly message.
  - Both run at 390 and 1440 px. A shared check fails if any text is cut off or overlaps at 390, 768, 1024 or 1440 px.
- [x] **Step 2:** Add the manifest, icons (the egg from the logo) and service worker. It stores the offline page only. Not the app's code, so nobody gets an old version, and never family data.
- [x] **Step 3:** Run `make check && make e2e`. Expected: all pass, coverage at least 80%.
- [x] **Step 4:** Install the PWA on a phone-sized screen and take screenshots of every page. Done: pictures of every page at 390 and 1366 px, and a test that the browser offers to install it. Not done: installing it on a real phone, which needs https (Phase 7).
- [x] **Step 5:** QA runs the test steps for every Phase 1 entry in `docs/features.json`. Set `"passes": true` only for those that pass. Update `docs/progress.md`. Commit `feat: add PWA install and full journeys`.
- [x] **Step 6:** Stop building, and review all the code of the phase (D-19). Two `reviewer` subagents work side by side: one reads the server, one reads the screens and browser tests. The lead sorts what they find and fixes what must be fixed, `qa` re-checks it, and the lead commits. Changed in the API: signing up, signing in and `POST /api/parent-session` now reply with `{key}`, the page's half of the parent's key (D-21).
- [x] **Step 7:** Tell the owner what the review found and what was fixed. Phase 2 starts only after that, once they've approved its steps.

---

## How you'll test this phase

1. Open `http://localhost:1001` and sign up.
2. Add two children with different years, and try to add a third.
3. Tap **Children's area** and enter as one child.
4. As the child, try to get into the parent area.
5. Enter a wrong PIN 5 times.
6. Sign out, and check that no names are left on the screen.

## QA and review log

Used at the end of the phase to decide whether QA (D-16) and the reviewer (D-19) are worth their cost. Reviews get their own rows.

| Task | Rounds | Real problems found | Tokens used |
|---|---|---|---|
| 1 | 1 | 4: unsafe start-up when a setting is missing, frozen database never reported, disk space never freed, wrong command in the docs. Plus 2 gaps in the tests. | 128,000 |
| 2 | 2 | 5: emails in the database log, an odd email blamed on us, lookalike emails making a second account, part of the secret key printed when a start fails, a huge email freezing the server. Plus 4 gaps in the tests. | 132,000 |
| 3 | 2 | 3: an error when another tab signs out at the same moment, a pause that could last seconds instead of 15 minutes, the parent area locking up to a minute early. Plus 6 gaps in the tests. | 145,000 |
| 4 | 2 | 2: a double tap on "delete account" kept the parent's email, and blank-looking nicknames were accepted. Plus 4 gaps in the tests, two of which only caught a mistake by luck. | 161,000 |
| 5 | 1 | None. | 139,000 |
| 6 | 2 | 4: stuck on the logo when the server's reply is broken, larger text running off the page or onto a dark hill, **Try again** looking dead, a corrected field still marked wrong. Plus 10 gaps in the tests. | 271,000 |
| 7 | 3 | 9: a double tap could delete a child, unsaved details shown on the wrong nest, a child added twice, typing lost during a slow save, lost keyboard focus. Then, from the fixes: a child replaced after a lost reply, a new PIN that sent nobody out, double taps still changing other things, no sign that deleting was going on. Plus 8 gaps in the tests. | 322,000 |
| 8 | 5 | 6: a password saved in the browser let a child into the parent area (four rounds, because each fix left another way in), Back during a slow PIN opened the wrong page, eggs stuck on the PIN page, a countdown upset by the device's clock, a suggested password that would strand its parent, a refused password left for a child to read. Plus 1 gap in the tests. The lead found one more: buttons moving while the nests load. | Over 400,000 (the count started again partway) |
| 9 | 3, by two agents side by side | 8: two parents undid each other's change, an empty screen when the connection drops halfway, a very slow line that never recovered, and five in the first fixes for those (the new message covering a working app, flashing between pages, a false "Saved.", reloading every 5 seconds, reloading an open app). Plus 2 gaps in the tests. The lead found two more: the message couldn't be seen while a styles file hung, and test reports reloaded open pages. | Over 700,000 |
| Review: server | 1 | None that had to be fixed. 5 improvements, among them a test that could pass without proving anything. | 223,000 |
| Review: screens | 1 | 1 serious: on a slow line, the parent area could open by itself after the parent had gone back. Plus 5 improvements and 4 small things. | 308,000 |
| Fixes from the review | 4 | 7: three ways round the first fix (another site, Back after signing in, leaving just as the reply lands), a page stuck in Firefox after Back, a new account's password left in its box, a button that still jumped at some widths, a blank page on a slow Back. Plus 1 gap in the tests. The lead found one more: a typed password left on a page the browser kept. After the last round the lead made QA's own suggested change for the blank page. QA didn't check it again; a new browser test does, in Chromium and Firefox. | 991,000 |
