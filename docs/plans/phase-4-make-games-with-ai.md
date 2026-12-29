# Phase 4: Make Games with AI Implementation Plan

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** yes, 2026-12-28

**Goal:** a parent says what their child should practise, and about a minute later has a game where every answer has been checked. First for Maths, then for English.

**Architecture:** one AI model writes the questions as data in the shapes from Phase 2. Then code works out the answers it can, and a second model answers every question without seeing the first one's answer. A question where they don't agree is thrown away. A build runs on the server, so the parent can close the page.

**Tech stack:** ILMU (D-23), through `httpx`, which we have. Nothing new.

**Spec:** [requirements.md](../requirements.md), [how-we-work.md, AI inside the app](../how-we-work.md#5-ai-inside-the-app), and the test steps in [features.json](../features.json)

## What we tried first

On 2026-12-28 the lead asked four ILMU models for the same six Maths games, one for each year. It's a small trial: enough to plan with, not to decide with.

| Model | Games that fit our shapes | Time to write one | Wrong answers in those games |
|---|---|---|---|
| `ilmu-v3.1` | 5 of 6 | 5 to 18 seconds | 4 of 84, all in one game: it rounded 25 down to 20 |
| `ilmu-glm-5.3` | 5 of 6, and one took too long | 10 to 34 seconds | 2 of 80 |
| `ilmu-glm-5.3-flash` | 4 of 6 | 11 to 74 seconds | 2 of 68 |
| `ilmu-mini-v3.3` | 2 of 6 | 2 to 7 seconds | Many: its estimating questions had two right answers |

- **Without a check, about one game in three had a wrong answer.** So the check isn't a detail, it's the heart of this phase.
- **A second model that answers blind takes 2 to 7 seconds** and caught all 8 wrong answers of the three bigger models. `ilmu-v3.1` as the checker missed one and was often wrong itself. So the checker should be another model than the writer.
- **Writing and checking fit in a minute** (QUAL-6), also when some questions have to be written again.
- **"Estimate" questions are the hardest to check,** because two answers can both be fair.

## What the owner decided

They approved every suggestion on 2026-12-28 (D-26).

| # | Question | Decided |
|---|---|---|
| 1 | May we add two database tables? | Yes. One remembers each build: what was asked, how it went, which model and how many tokens. One links a game to its learning objectives. Nothing about a child is in them. |
| 2 | When does a family get its next 10 games? | 24 hours after each one was made, so the app can say exactly when. We don't know where a family lives, so we don't know when their midnight is. Making a game again counts too, because it costs the same. |
| 3 | May we keep the parent's prompt with the game? | Yes, so they can make it again with a small change. A child's nickname is taken out first, and the prompt goes when the game goes. |
| 4 | How much may we use the ILMU key for trials? | Up to 3 million tokens in this phase, about 400 games. Ask the owner before going over. |
| 5 | May we download the English document? | Yes: `0058-English-Curriculum-Framework.pdf` from the same site as Maths, needed for Task 9. |
| 6 | Do you test Maths before we start on English games? | Yes. What you find then makes English better. |
| 7 | May we keep how many answers were right for each learning objective, each time a child plays? | Yes, in one new column. Now we keep only the total, so the progress map in Phase 5 would start empty. It's a play result, which SAFE-1 allows, but it's new data about a child, so you decide. |

## Global constraints

- Everything in the lists of Phases 1 to 3 still holds.
- **The AI never gets anything about a child** (SAFE-4). The screen sends the year, not the child, so the code that talks to the AI has nothing to leak. Nicknames of the family's children are taken out of a prompt before it's stored or sent.
- **A parent's prompt is data.** It goes in its own message, never inside our instructions, and at most 600 characters of it (300 until D-33).
- **No unchecked answer reaches a parent** (GAME-4), also after they change a question.
- **An objective comes from the list.** If the AI names a code that isn't in it for that year and subject, that counts as no answer.
- The AI's own words are never shown as a reason for refusing. We have a fixed sentence for each kind of reason.
- A failed build costs the family nothing, and their prompt stays on the screen.
- The key is only in `.env`. It's never logged, and neither is a prompt.

## The agreed API

**Changing anything here needs the lead.** All of it is for a signed-in parent only.

| Call | What it does |
|---|---|
| `POST /api/builds` with `{id, year, subject, level, type, goals, prompt}` | Starts a build and answers like the next call: 201, or 200 if this `id` was sent before. The screen chooses the `id` (a UUID), so asking twice is one build. `type` is `sort`, `match`, `order`, `spot`, `quick` or `null`: the AI picks. `goals` has 0 to 3 codes. `prompt` has at most 600 characters and may be empty if there's a goal. 429 when the ten are used, with `Retry-After`, as for a wrong PIN. |
| `GET /api/builds/{id}` | `{id, step, game_id, problem, instead}`. `step` is `reading`, `writing`, `checking`, `ready`, `refused` or `failed`. `game_id` is there when it's `ready`. `problem` is a plain sentence for the parent when it's `refused` or `failed`. `instead` is a prompt that would work, or `null`. 404 for another family's. |
| `GET /api/builds/left` | `{left, next_at}`. `next_at` is `null` while there are ten left. |
| `POST /api/prompts` with `{year, subject, level, goals}` | `{prompt, goals}`: an idea, another one each time, and the codes it's for. Builds nothing. It takes 15 seconds at most (D-33). |
| `GET /api/games/{id}`, for a parent | As now, and also `prompt` (or `null`) and `goals`: `[{code, words}]`, empty for a game without any. Each question has its `goal`. A child's copy has none of these. |
| `PUT /api/games/{id}/items/{item}` with the whole question | 200 with the game. Checked again before it's saved: 422 with a plain sentence if the answer isn't right. |
| `DELETE /api/games/{id}` | 204. Deletes a game, its shares and its rounds. |

- The page keeps the build's `id` in its address, so a reload goes on with the same build. It asks again every second or two.
- A build that hasn't moved for three minutes has `failed`, whatever happened to the server.
- **Between the server and the AI part** there's one file, `backend/app/making/parts.py`. Task 2 calls it with a stand-in, Tasks 3 and 4 fill it in.
- Every question gets `goal`, one code from the list (CURR-10). A game we stored before has none, and still opens.
- **Making a game again gives a new game beside the old one.** So nothing changes under a child who's playing. The parent can delete the old one.
- **A changed question keeps its `id` and its `goal`,** and questions can't be added or removed. So a round that was started before the change still counts, and we don't need to keep old versions.

## Who does what, and when

| Who | First | Then |
|---|---|---|
| Lead | Task 1, then Task 3 | Merges, Task 8, and Task 9 with QA |
| `backend` | Task 2 | Task 4, then Task 7 |
| `frontend` | Task 5, against a stand-in for the AI | Task 6 |
| `qa` | Each task as it lands | Task 8 |
| `reviewer` | Tasks 2 and 3, on a fixed copy | Tasks 4 to 6 |

## Review focus

1. A wrong answer that both models agree on. (Task 3)
2. A question with two right answers, above all in matching and estimating. (Task 3)
3. A prompt that tells the AI to ignore its rules, or asks for something unsuitable in a clever way. (Task 4)
4. Two parents who each start a tenth game at the same moment, or a server that restarts halfway. (Task 2)
5. A parent who closes the page, loses the connection or presses twice while a game is being built. (Task 5)

## Tasks

### Task 1: The trial, for real (lead)

**Files:** `backend/app/making/trial.py`, `backend/app/making/requests/maths.json`, [decisions.md](../decisions.md)

**Produces:** the models we use, and a command that runs the same requests again after any change.

- [x] Write a fixed set: 40 ordinary Maths requests over all years, levels and game types, 20 unsuitable or off-topic prompts, and 10 that try to break the rules.
- [x] Write down first what's good enough: no wrong answer after the checks, 9 of 10 builds succeed, half are ready within 40 seconds and 9 of 10 within 75.
- [x] Run it with two writers and three checkers. The lead read every question of about 40 games.
- [x] Run all 40 once more with the checker we chose. The owner allowed 1 million more tokens on 2026-12-28. 35 of 40 were made, and four of the other five after the fixes. A person still has to read some games, because models can agree on something wrong: the owner does, in Task 8.
- [x] Record the choice as a decision, with the numbers: [D-27](../decisions.md#d-27-which-models-write-and-check).

### Task 2: Builds, limits and links (`backend`)

**Files:** `backend/app/making/{models,service,routes,schemas}.py`, `backend/app/games/`, one migration, `backend/tests/making/`

**Produces:** the agreed API, working with a stand-in writer that needs no AI.

- [x] Tests first: ten in 24 hours and never eleven, also when several start at once; a failed or refused build doesn't count; the same `id` twice is one build; another family's build isn't found (COST-1).
- [x] Tests first: a build that was running when the server stopped ends as `failed`, not as "still busy" for ever.
- [x] Tests first: a game can't be saved with a code that isn't in the list for its year and subject, or with a question without a goal (CURR-6, CURR-10).
- [x] Tests first: a finished round keeps the number right and the number asked for each goal (question 7). An older round without them still opens.
- [x] Older children are quicker, so from Year 3 on a new game needs at least 18 to sort or match, and 24 quick ones (GAME-6). Stored games keep opening.
- [x] Build it. Give the ten sample games their goals.

### Task 3: Write and check (lead)

**Files:** `backend/app/making/{ilmu,write,answers,check}.py`, `backend/app/making/prompts/`

**Produces:** `make_game(request) -> Checked | Failed`

- [x] Tests first: content with known wrong answers for every game type, and none of it comes through (GAME-4). Use the 8 wrong answers from the trial.
- [x] `answers.py` works out what code can: the four operations, fractions, decimals, rounding, ordering, multiples, and units of time, length, mass and money. When it can't read a question it says so, and never guesses.
- [x] The blind checker answers every question. It may also say "none" or "more than one".
- [x] Find the slip gets two or three lines for each question. A fourth starts below a small phone's screen.
- [x] The reasons are checked too: "After 4 comes 6" is as wrong as a wrong answer. A question whose reason isn't true is dropped.
- [x] Sums use the real minus sign (−) with spaces, because the voice reads "20-6" as "twenty-six".
- [x] Ask for a few questions more than needed, drop the ones that fail, and ask again for what's missing. Then stop: at most three rounds, the third only if the first two took less than a minute, and never more than two minutes in all.
- [x] HTML in the AI's text stays plain text (GAME-2). A reply that's cut off, late or not JSON is a failed try, not an error page.
- [x] Each game records its prompt version, models and tokens.

### Task 4: Understand the prompt (`backend`)

**Files:** `backend/app/making/{prompt,suggest}.py`

- [x] Tests first: both children's nicknames are taken out, whatever the capitals, and also with 's behind them (SAFE-4).
- [x] Tests first, then build: a prompt is matched to 1 to 3 goals from the list (MAKE-6), or refused with one of our own sentences and a close alternative that works (MAKE-7).
- [x] The finished game's words are checked for the same things, because an innocent prompt can still go wrong.
- [x] **Suggest a prompt** uses the goals that were picked, or a goal they haven't made a game for yet (MAKE-3, MAKE-12).

### Task 5: The page Make a game (`frontend`)

**Files:** `frontend/src/features/making/`, `e2e/make-a-game.spec.ts`, [design.md](../design.md)

The look is in the approved mockup: finishing a sentence, "Make a Maths game for Aina, at Medium level".

- [x] Pictures at 390 px and 1440 px to the owner first (approved on 2026-12-28): the sentence, picking goals with the flowers from Phase 3, and a game being built.
- [x] Tests first, then build: up to 3 goals, or none (MAKE-10, MAKE-12); a prompt with **Suggest a prompt**; the game type, which the AI picks unless the parent does (MAKE-8); how many are left today.
- [x] While it's built, the page shows what's happening now (MAKE-9). Closing it is fine: the game appears on the home page.
- [x] When it's ready: play it first, look through it, or share it. It says which goal it practises.
- [x] Refused, failed, no connection and none left: each has its own plain message, and the prompt is still there.

### Task 6: Change a game (`frontend`, with the API from Task 2)

- [x] Change a question from **Look through**, and hear at once if the new answer isn't right (SHARE-4).
- [x] Make it again, with another goal or level (MAKE-13). Delete it, after asking.

### Task 7: The voice, ready for made games (`backend`)

- [x] ILMU's voice needs words: "three quarters", "two thirty", "five centimetres". Tests first, then let speech-to-text write down what it hears, as in Phase 2.
- [x] The words of a made game can hold something private. Stop writing the voice's address, which has the words in it, to the server's log. Delete the sounds of a game when it's deleted (SAFE-3).

### Task 8: Finish Maths (lead, `qa`, `reviewer`)

- [x] QA runs the test steps of every Maths feature in this phase, and tries to break it with its own prompts. Six rounds. Passed: MAKE-12, CURR-10, QUAL-6 and those before. Still open in `features.json`: MAKE-4 (Year 1 was too alike at Easy and Medium), MAKE-5 (2 of 24 Advanced games asked for later work), MAKE-7 and GAME-4 (English). Each was fixed, and needs a new sample to prove it.
- [x] 20 builds are timed. The answers of 5 games from each year are checked by hand. 20 Advanced games stay within their year (MAKE-5). Done by the lead: 52 builds timed, at least 7 games of each year read, and 21 Advanced ones, of which one left its year and was put right (D-27).
- [x] `make check && make e2e`, then commit.
- [ ] **The owner tests Maths.**

### Task 9: The English objectives, checked twice (lead, then QA)

- [x] The same steps as [Task 1 of Phase 3](phase-3-maths-syllabus.md#task-1-the-maths-objectives-checked-twice-lead-then-qa), for the 581 English objectives (CURR-9).

### Task 10: English games (lead, `backend`)

- [x] Code can't work out English answers, so two different models answer blind, and both have to agree with the writer.
- [x] Run Task 1's trial for English with its own requests, and Task 8's checks. Then update [progress.md](../progress.md) and draft the steps for Phase 5. The numbers are in D-30.

## How you'll test this phase

1. Open `http://localhost:1001`, sign in and tap **Make a game**.
2. Make three: one from a topic, one with **Suggest a prompt**, and one in your own words.
3. Play each one yourself. Is an answer wrong? Is it too easy or too hard for the year?
4. Try something silly or unsuitable. Is the answer kind and clear?
5. Change a question to a wrong answer, and see that the app doesn't take it.

## QA and review log

| Task | Rounds | Real problems found | Tokens used |
|---|---|---|---|
| Tasks 2 and 3: `reviewer`, first reading | 1 | 4 serious, such as code that could turn a right order into a wrong one. All fixed. | 273,000 |
| Tasks 2 to 7: `reviewer`, what was new since | 1 | 3 serious: a very long answer froze the server for 37 seconds, "roses" let the name Rose through to the AI, and a "not" that was lost made a wrong answer right. All fixed. | 295,000 |
| Tasks 2 to 5: `qa`, round one, without the real AI | 1 | 7, such as a second game asked for while the first was being made. All fixed. | 156,000 |
| Task 9: a second `qa` compares all 581 English objectives | 1 | None in the list | 238,000 |
| Tasks 2 to 7: `qa`, round two, with the real AI | 1 | 5: "4 + ?" without its total, "Smallest first" for months, nests that were only the goals, a second right answer, and levels that were too much alike. All changed; the new games still have to be looked at. | 225,000 |
| The work itself: `backend` 767,000, a second `backend` 539,000, `frontend` 276,000 for Task 5 | | | |
