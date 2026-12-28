# Phase 2: Play and Share Implementation Plan

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** yes, 2026-12-28

**Goal:** a parent can play five kinds of game, share each one with either child or both, and the child can play it again and again and collect stars.

**Architecture:** a game is data, never code: a type, a title and a list of items in a fixed shape. The server checks the shape and decides who may see it. The screens have one shared frame (start, progress, kind feedback, listening, stars) and five small boards that plug into it. In Phase 4, AI fills in the same shapes.

**Tech stack:** as in Phase 1, plus Motion for animation, which is in the approved stack but not installed yet.

**Spec:** [requirements.md](../requirements.md), [design.md](../design.md), and the test steps in [features.json](../features.json)

## What the owner decided

On 2026-12-28 the owner agreed to all five suggestions. Later that day they chose ILMU's voice instead of the device's (D-23), and asked for the whole phase to be finished before the next report.

| # | Question | My suggestion |
|---|---|---|
| 1 | Which voice reads to Years 1–2? | The voice built into the phone or computer. It's free and works today. If it sounds poor when you test it, we look at a paid voice in Phase 4. |
| 2 | Does the quick-fire game have a clock? | No. Each right answer moves the dinosaur along a path. A clock would reward speed, and CHILD-4 says stars reward learning only. |
| 3 | How are stars given? | 3 for everything right first time, 2 for at least 6 in 10 right first time, 1 for finishing. This is what the mockup does. |
| 4 | May we add three database tables and Motion? | Yes. The tables hold games, who they're shared with, and rounds played. Nothing new about a child is stored except play results, which you've already agreed to. |
| 5 | May the browser tests be checked for mistakes like the rest of the code? It means adding tools we already use (TypeScript and ESLint) to the `e2e` folder. | Yes. A test that forgets to wait can pass without testing anything, and nothing would tell us now. |

## Global constraints

- Everything in Phase 1's list still holds.
- No AI in this phase. The sample games are written by hand and every answer is checked by a test.
- Sample games never claim to match a syllabus objective. Those arrive in Phase 3, from the checked source.
- A game takes 5 to 10 minutes, so it has enough items for that, and at most 24. See "How long a game takes" below.
- An item's text is at most 80 characters, and its explanation at most 160. All of it is shown as plain text, never as HTML.
- Nothing is lost by a wrong move. The child sees why, then tries again.
- Everything can be played by touch, mouse or keyboard alone, with targets of at least 64 px.

## Review focus

Likely to catch real people out. Each has a test in the task shown.

1. A game is unshared while the child is playing: the round can still be finished and counts. (Task 2)
2. A child opens the address of a game that isn't shared with them: it looks as if it doesn't exist. (Task 2)
3. The connection drops at the end of a round: the result is kept and sent again, and counts once. (Tasks 2 and 3)
4. The device has no voice, or its sound is off: the game says so and can still be played. (Task 3)
5. A long word, a big number or 200% text on a phone: nothing is cut off on any board. (Tasks 3 to 5)

## How long a game takes

Worked out on 2026-12-28, when 12 questions turned out to be over in about 3 minutes. The movement was measured in a browser at the end of the phase. The thinking times are the lead's estimates, until a real child has played.

| Type | Thinking and tapping, each | The game's own movement, each | Fewest items | Our samples: Year 1, Year 3 | How long they take |
|---|---|---|---|---|---|
| Sort | 12 s (15 s in Years 1 and 2, with listening) | 1.5 s | 14 | 14, 18 | 4.9 and 5.2 min |
| Match | 12 s (15 s) | 1.1 s | 16 | 16, 18 | 5.5 and 5.1 min |
| Put in order | 6 s for each card | 1.6 s for each card | 10 | 12, 10 | 5.7 and 6.3 min |
| Spot the mistake | 6 s for each line (7.5 s) | 4 s, with reading the right line | 12 | 14, 12 | 5.6 and 5.3 min |
| Quick-fire | 8 s (10 s) | 1.5 s | 20 | 20, 24 | 5.0 and 5.0 min |

One question in five is wrong the first time. That one takes its time again, and about 6 s to read why.


## Who does what, and when

| Step | Lead | `backend` | `frontend` 1 | `frontend` 2 |
|---|---|---|---|---|
| 1 | Task 0, then Task 1: shapes, API and sample games | | | |
| 2 | Reviews and merges | Task 2 | Task 3 | |
| 3 | Fixes what QA finds | | Task 4 | Task 5 |
| 4 | Task 8 | | Task 6 | Task 7 |

`qa` checks each task when it's merged. Task 1 is checked together with Task 2, where it's first used. `reviewer` reads the phase at the end of Task 8.

---

### Task 0: Children on the sign-in page (ACC-12)

Asked for by the owner on 2026-12-28 (D-22).

**Files:** `frontend/src/features/child-area/ChildrenSignIn.tsx`, `frontend/src/features/accounts/{AccountPage,SignIn}.tsx`, tests beside them, `e2e/`

- [x] **Step 1:** Write failing tests: a family's device shows each child's nest, and tapping one opens their PIN page; a new device shows no names and says what to do first; a child who is already inside sees only their own nest; the parent's form works before the nests arrive and when they never do.
- [x] **Step 2:** Build it. The nests stand where the drawing was, and nothing moves when they arrive.
- [x] **Step 3:** Try it in the owner's Chrome, then run `make check && make e2e`. Expected: pass. Commit `feat: let children enter from the sign-in page (ACC-12)`.

### Task 9: The nests stay after Sign out (ACC-13)

Asked for by the owner on 2026-12-28 (D-24), after signing out and finding no way in for the children. It comes before Task 8, so that the last check covers it.

**Files:** `backend/app/access/{routes,service}.py`, `frontend/src/features/accounts/SignIn.tsx`, `frontend/src/features/child-area/ChildrenSignIn.tsx`, `frontend/src/features/parent-area/{ParentHome,YourAccount,OpenParentArea}.tsx`, tests beside them, `e2e/`

**Interfaces**
- Produces: `POST /api/auth/sign-out` ends the parent's session and keeps the device linked. **Children's area** uses it too, so `/api/handover` goes. `DELETE /api/device` forgets the device, for the parent only.

- [x] **Step 1:** Write failing tests: after signing out a child enters with their PIN and the parent area asks for the password; only the parent can forget the device, and then no name is left, in other tabs too; on a device that knows the family the form is behind **For parents**, and the Back button closes it; on a new device it's open.
- [x] **Step 2:** Build it, and try it in the owner's Chrome.
- [x] **Step 3:** Run `make check && make e2e`. Expected: pass. Commit `feat: keep the children's nests after signing out (ACC-13)`.

### Task 1: The shapes everyone builds on (GAME-1, GAME-3)

**Files:** `backend/app/games/{content,samples}.py`, `backend/app/games/samples/*.json`, `backend/tests/games/test_content.py`, `frontend/src/features/games/content.ts`

**Interfaces**
- Produces: `GameContent`, one of five Pydantic models chosen by `type`, and the same types in `content.ts`. Every item has `id`, `why` and an optional `say` for text that doesn't read aloud well, such as `3 + 4`.

| Type | Shape |
|---|---|
| `sort` | `groups: [{id, label}]` (2–4) and `items: [{text, group}]` |
| `match` | `pairs: [{left, right}]`, shown 4 at a time |
| `order` | `items: [{ask, cards}]`, with 3–5 cards stored in the right order |
| `spot` | `items: [{ask, lines, wrong, fix}]`, with 2–4 lines, `wrong` being the position of the one mistake |
| `quick` | `items: [{ask, choices, answer}]`, with 2–4 choices |

- Produces: `check_content(raw: dict) -> GameContent`, which refuses anything that doesn't fit
- Produces: five Year 3 Maths samples, one of each type, and one Year 1 sample of each type with 10 short items

- [x] **Step 1: Write the failing tests:** a sort item in a group that doesn't exist, two equal right-hand sides in `match`, two equal cards in `order`, a `wrong` or `answer` outside the list, two equal choices, 9 or 16 items, and text over the limit are all refused. Each sample passes, and its answers are worked out again by the test, not copied.
- [x] **Step 2:** Write the models, the TypeScript types and the samples. A test compares the two sets of types, using one sample of each type.
- [x] **Step 3:** Agree the API in Task 2, then run `make check`. Expected: pass. Commit `feat: add game content shapes (GAME-3)`.

### Task 2: Games, sharing and rounds on the server (SHARE-1 to SHARE-3, SHARE-6, CHILD-2 to CHILD-4, ACC-11)

**Files:** `backend/app/games/{models,schemas,service,routes,stars}.py`, `backend/app/child_area/routes.py`, `backend/app/tools/demo.py`, migration, `backend/tests/games/*`

**Interfaces**
- Produces: tables `games(id, parent_id, title, subject, year, level, content, created_at)`, `shares(game_id, child_id, shared_at)` and `rounds(id, game_id, child_id, started_at, finished_at, first_time_right, items, stars)`
- Produces, for a parent: `GET /api/games` → `[{id, title, type, subject, year, level, shared_with}]`; `GET /api/games/{id}` → the same with `content`; `PUT /api/games/{id}/shares {child_ids, instead_of}`, where an empty list unshares it
- Produces, for a child: `GET /api/child/home` → `games: [{id, title, type, subject, is_new, best_stars}]`, new ones first; `POST /api/child/games/{id}/rounds {id}` → `content`; `PUT /api/child/rounds/{id} {tries: {item_id: number}}` → `{stars, best_stars}`
- Produces: `stars_for(first_time_right: int, items: int) -> int`

- [x] **Step 1: Write the failing tests**

```python
@pytest.mark.parametrize(("right", "stars"), [(10, 3), (9, 2), (6, 2), (5, 1), (0, 1)])
def test_stars(right, stars):
    assert stars_for(right, 10) == stars

async def test_a_game_that_is_not_shared_looks_missing(child_client, game):
    assert (await start_round(child_client, game)).status_code == 404

async def test_a_round_can_be_finished_after_unsharing(child_client, parent_client, shared_game): ...
async def test_finishing_the_same_round_twice_counts_once(child_client, shared_game): ...
async def test_a_worse_result_does_not_replace_the_best(child_client, shared_game): ...
async def test_a_parents_own_play_is_not_a_result(parent_client, game): ...
async def test_changing_the_year_keeps_games_and_results(parent_client, played_game): ...
async def test_a_game_cannot_be_shared_with_another_familys_child(parent_client, other_child): ...
```

- [x] **Step 2:** Implement. The server works out the stars from the tries, and refuses item IDs that aren't in the game. A round belongs to one child. Add every route to `test_who_can_do_what.py`.
- [x] **Step 3:** `make demo` gives the demo family all the samples, with two of them shared. Run `make check`. Expected: pass. Commit `feat: add games, sharing and rounds`.

**The API, agreed on 2026-12-28.** Whatever isn't yours looks missing (404).

| Who | Request | Reply |
|---|---|---|
| Parent | `GET /api/games` | `[{id, title, type, subject, year, level, shared_with: [child_id]}]`, newest first |
| Parent | `GET /api/games/{id}` | the same, with `content` |
| Parent | `PUT /api/games/{id}/shares {child_ids, instead_of}` | the game, without `content`. An empty list unshares it. `instead_of` is who had it on this parent's screen. If someone else has changed that since, it's 409 and nothing changes: the screen looks again, and warns about different years if it now has to |
| Child | `GET /api/child/home` | `{nickname, avatar, games: [{id, title, type, subject, level, is_new, best_stars}]}`, new ones first. `is_new` means never finished; `best_stars` is then null |
| Child | `POST /api/child/games/{id}/rounds {id}` | 201 `{id, title, type, subject, level, listen, content}`, where `id` is the game's. The screen chooses the round's ID, so asking again is safe. `listen` is true if the child or the game is in Year 1 or 2 |
| Child | `PUT /api/child/rounds/{id} {tries}` | `{stars, best_stars}`. `tries` has every item's ID and how many tries it took, 1 being right first time. Sending it again changes nothing |

### Task 2b: The voice (GAME-7)

**Files:** `backend/app/voice/{ilmu,routes,words}.py`, `backend/tests/voice/*`, `.env.example`, `docker-compose.yml`

**Interfaces**
- Produces: `GET /api/voice/{game_id}?text=...` → an MP3, for a parent who owns the game, or a child it's shared with or who has started a round of it. 404 if the text isn't in that game or isn't one of our own short phrases. 503 if there's no voice just now.
- Produces: `aloud(text) -> str`, which turns `3 × 4 = 12` into "3 times 4 equals 12"

- [x] **Step 1:** Write failing tests: only words from a game this person may play; the same words are asked for once, also when two devices ask together; a slow, failing or missing ILMU gives 503 and nothing half-finished is kept; the key never appears in a reply or a log.
- [x] **Step 2:** Build it. Sounds are kept in files, named by what was said and how, on a Docker volume. No new table.
- [x] **Step 3:** Listen to it. Run `make check`. Expected: pass. Commit `feat: read games aloud with ILMU (GAME-7)`.

### Task 3: The game frame, and the sorting game (GAME-1, GAME-5 to GAME-8)

**Files:** `frontend/src/features/games/{Game,useRound,useVoice,Finish}.tsx`, `boards/Sort.tsx`, tests beside each file

**Interfaces**
- Consumes: `content.ts` from Task 1. Until Task 2 is merged, the tests use the samples.
- Produces: `<Game id content listen onFinish(tries) onLeave>`, where `id` is the game's, and `Board`, which each game type fills in. It gets `content, order, onTry(itemId, isRight, until?), phase, listen, voice, calm, egg`, and draws with `<Question>`, `<Stage>` and `<Hear>`. `Board.ts` says how
- Produces: `useVoice() -> { canSpeak, say(text), stop() }`. It plays the server's voice (Task 2b), and the device's own if that fails. Our own spoken phrases are listed once, in `features/games/phrases.ts`; the server's copy is `backend/app/voice/phrases.json`, and a test keeps them the same.
- Produces: a page to try every sample at `/try/`, on the development server only. It never ships.

- [x] **Step 1:** Write failing Vitest tests: items come in a different order each time; a wrong move shows that item's `why` and the item can be tried again; only first tries count towards the result; every word needed can be heard and heard again when `listen` is on; a device without a voice says so; leaving stops the voice; finishing without a connection keeps the result and sends it once when it's back.
- [x] **Step 2:** Build the frame and the sorting board to match the approved mockup, with dragging, tapping and keyboard.
- [x] **Step 3:** Run `make check && make e2e`. Expected: pass. Commit `feat: add the game frame and sorting game`.

### Task 4: Match, and put in order (GAME-3)

**Files:** `frontend/src/features/games/boards/{Match,Order}.tsx`, tests beside each file

- [x] **Step 1:** Write failing Vitest tests for each board: a right move, a wrong move and trying again; the last item finishes the game; keyboard alone; listening alone; the longest allowed text in full.
- [x] **Step 2:** Build both boards in the Meadow look. Each needs its own idea from the dinosaur world, shown to the lead as a picture before it's finished.
- [x] **Step 3:** Run `make check && make e2e`. Expected: pass. Commit `feat: add matching and ordering games`.

### Task 5: Spot the mistake, and quick-fire (GAME-3)

**Files:** `frontend/src/features/games/boards/{Spot,Quick}.tsx`, tests beside each file

- [x] **Step 1:** Write the same failing tests as Task 4 for these two boards. Also: finding the mistake shows the `fix`; quick-fire has no clock, and answering slowly gives the same stars.
- [x] **Step 2:** Build both boards, as in Task 4.
- [x] **Step 3:** Run `make check && make e2e`. Expected: pass. Commit `feat: add spot-the-mistake and quick-fire games`.

### Task 6: The parent's games (SHARE-1 to SHARE-3, SHARE-5, SHARE-4 unshare only)

**Files:** `frontend/src/features/parent-area/`, `frontend/src/features/games/Share.tsx`, tests beside each file

- [x] **Step 1:** Write failing Vitest tests: a parent can look through a game's questions and answers without playing; a parent can play any game to the end, and it says their play isn't counted; sharing offers each child and both; children in different years bring a warning that names the game's year, and the parent can still go ahead; unsharing asks first.
- [x] **Step 2:** Build the list of games on the parent's home, the page to look through one, the play page and sharing.
- [x] **Step 3:** From the Phase 1 review: when a parent hands over the device or signs out, their other open tabs close straight away, instead of when the server next answers. Use the browser's `BroadcastChannel`. Write a browser test with two tabs first.
- [x] **Step 4:** Run `make check && make e2e`. Expected: pass. Commit `feat: add playing first and sharing (SHARE-1 to SHARE-5)`.

### Task 7: The child's games (CHILD-2 to CHILD-4)

**Files:** `frontend/src/features/child-area/`, tests beside each file

- [x] **Step 1:** Write failing Vitest tests: new games come first as unhatched eggs; each game shows its subject and best stars; playing again is one tap from the finish; a game unshared meanwhile disappears after the round with a kind message.
- [x] **Step 2:** Build the dashboard to match the approved mockup.
- [x] **Step 3:** Run `make check && make e2e`. Expected: pass. Commit `feat: add the child's games (CHILD-2 to CHILD-4)`.

### Task 8: Everything together

- [x] **Step 1:** Write the full journeys in `e2e/`: a parent plays and shares, the child plays each type, the parent unshares half-way. Run them at 390 and 1440 px.
- [x] **Step 2:** Time each sample at a child's pace, with mistakes. Change the number of items if it isn't 5 to 10 minutes.
- [x] **Step 3:** `qa` runs the test steps for every Phase 2 entry in `docs/features.json`. Set `"passes": true` only for those that pass.
- [x] **Step 4:** `reviewer` reviews the phase. Fix what must be fixed, have `qa` re-check it, and commit.
- [ ] **Step 5:** Show the owner. The question that matters: would your child play it again?

---

## How you'll test this phase

1. Run `make demo`, open `http://localhost:1001` and sign in as the demo parent.
2. Play all five games. Make some mistakes, and read what it says.
3. Share one with Aina and one with both. Look for the warning about their years.
4. Enter as Aina, and play. Play the same one again.
5. While Aina is playing on one device, unshare the game on another.
6. Try the Year 1 games with your eyes on the pictures only, listening to the voice.

## QA and review log

| Task | Rounds | Real problems found | Tokens used |
|---|---|---|---|
| 0 | 1 | None. One small thing fixed: on a slow line it said "Tap your nest" before there was one. | 172,000 |
| 1, 2 and 2b | 1 | None that break a requirement. Fixed: later sentences reached the voice without a capital. Two notes for Phase 4 are in [its plan](phase-4-make-games-with-ai.md). | 194,000 for QA, 240,000 for the backend engineer |
| 6 and 7 | 2 | 7, all fixed: two parents sharing at once could undo each other; a deleted child stayed on the parent's home; a message below the screen on a phone; with large text, eggs ran into each other; and three smaller ones. The lead found an eighth: on a slow phone, a double tap could press what came next. | 560,000 |
| Review of Tasks 0, 1, 2, 6, 7 | 1 | Nothing that must be fixed. Done from its list: sounds in parts for iPhones, one refused text no longer silences the voice for everyone, a limit on counted tries, and two rules that were written twice. Two points for Phase 4 are in [its plan](phase-4-make-games-with-ai.md). | 275,000 |
| 3, 5 and 9 | 3 | Sorting, the voice and the finish: taps right after a new question counted for it, "Play again" wasn't read aloud, and with "reduce motion" on, a double tap also answered the next question. All fixed. Nothing in Spot, Quick or the nests that stay. | 723,000 for QA, 600,000 for the frontend engineers |
| 4 | See the last round | QA checked it with everything together. | 204,000 for the frontend engineer |
| Second review: Tasks 3, 4, 5 and 9 | 1 | Nothing that must be fixed. Done from its list: letters nobody can see are refused in a new game; signing in again keeps the family's device, so the nests stay even if the parent leaves too soon; notes at the end are read aloud; long texts no longer freeze Put in order; and one measured rule for how wide words are, where there were three. | 297,000 |
| The last round: Task 4, all fixes, and every Phase 2 feature | 1 | 4, all fixed: with text at 200% on a phone, names of nests broke in the middle; the third stone was below a small phone's screen (a fourth still is, so a child scrolls for it); one reason in a sample wasn't true; and some letters nobody can see were still accepted. 111 double taps, none wrong. Two features can't be proven here: how long a real child plays (GAME-6), and listening on a real phone and tablet (GAME-7). | 168,000 |
| QA looks at the last four fixes again | 2 | The rule against letters nobody can see also refused ordinary pictures and Hindi, and a longer wait in the screen tests had made them weaker. Both done again, and right now. One browser test tapped a flower 0.28 s after **Play**, so the game took it for a double tap: the test now waits like a person. | 490,000 |
