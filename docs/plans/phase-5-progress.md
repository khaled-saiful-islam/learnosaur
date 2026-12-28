# Phase 5: Progress Implementation Plan

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** yes, 2026-12-28

**Goal:** a parent sees at a glance what their child has practised, what's left and how it's going, and makes the next game from there.

**Architecture:** when a child finishes a game, we already count the right answers for each learning goal (Phase 4). The server turns those counts into one of three states. The flowers on **What Aina learns in Maths** then show them, and so does the list in **Make a game**.

**Tech stack:** nothing new.

**Spec:** CURR-7, CURR-8, CURR-11 and MAKE-11 in [requirements.md](../requirements.md), and their test steps in [features.json](../features.json)

## Questions for the owner

The owner said yes to all four suggestions on 2026-12-28 (D-28).

| # | Question | Suggestion |
|---|---|---|
| 1 | When a parent deletes a game, does the child's progress from it stay? Now it goes too, so a goal could fall from **Doing well** back to **Not practised yet**. | **Yes, it stays.** We keep only "this goal, this day, 7 of 9 right", nothing from the game. It goes when the child or the account is deleted. It needs one small database table, which replaces the column from Phase 4. |
| 2 | **Doing well** is "8 of the last 10 answers right, over 2 or more plays". But one game has 18 questions or more, so the last 10 answers are always from one play. How do we count? | **Whole plays, newest first,** until there are at least 2 plays and 10 answers. Then 8 of every 10 must be right. |
| 3 | Does playing the same game twice count as 2 plays? A child may remember the answers. | **Yes, for now.** It's simple, and a bad play brings the goal back to **Practising**. Counting only plays on different days would be stricter. |
| 4 | May a parent tap a goal on the map to make a game for it? | **Yes.** It's the natural next step after "what's left", and **Make a game** can already open with a goal picked. |

## Global constraints

- Everything in the lists of earlier phases still holds.
- A goal marked "Do this one together" never gets a state, and never counts as covered (CURR-8).
- Progress is for the parent. A child never sees it, and neither does another family.
- A state is never shown by colour alone: it has a shape and words too.
- The AI never gets a child's progress (SAFE-4). A suggested prompt may be about a goal that isn't practised yet, but it doesn't say so.
- Words a parent uses: "Not practised yet", "Practising", "Doing well". No percentages and no marks.

## The agreed API

`GET /api/children/{id}/progress?subject=maths`, for the child's own parent only. 404 for another family's child, 403 for a child.

```json
{
  "goals": [
    { "code": "3Ni.04", "state": "practising", "right": 14, "asked": 18, "plays": 2, "last_played": "2026-12-28T09:30:00Z" }
  ]
}
```

- Only goals with at least one finished play are in the list. All others are "Not practised yet".
- `state` is `practising` or `doing_well`. `right`, `asked` and `plays` are what the state was worked out from, so the page can say "14 of 18 right in the last 2 plays".
- It has every year, because a child in Year 4 may still play a Year 3 game.
- An older round without counts, from before Phase 4, is left out.
- A play counts from when it began, and so does `last_played`. A tablet without internet can send its result days later, when the child has already played on.

## Who does what, and when

This phase needs nothing from the English games. So `backend` and `frontend` can start it while the lead and `qa` do Tasks 8 to 10 of Phase 4.

| Who | First | Then |
|---|---|---|
| `backend` | Task 1 | Help with English (Phase 4, Task 10) |
| `frontend` | Task 2, against made-up answers in the agreed shape | Task 3 |
| `qa` | Each task as it lands | Task 4 |
| `reviewer` | Tasks 1 to 3 together, on a fixed copy | |

## Review focus

1. A game is deleted, unshared or changed after it was played: does the progress stay right? (Task 1)
2. Two children in one family: does one ever see the other's marks, also after switching quickly? (Tasks 2 and 3)
3. A round that's finished twice because the reply got lost. It counts once. (Task 1)
4. A child who does well and then badly, and the other way round. (Task 1)
5. A child with hundreds of plays. The page still opens quickly. (Task 1)

## Tasks

### Task 1: Work out the state (`backend`)

**Files:** `backend/app/progress/{models,states,routes,schemas}.py`, `backend/app/games/rounds.py`, one migration, `backend/tests/progress/`

**Produces:** the API above, and `state_of(plays: Sequence[Play]) -> State`, where `Play` is `(right: int, asked: int)`, newest first.

- [x] Tests first for `state_of`, which needs no database: `5/5, 3/5` is doing well; `4/5, 3/5` is practising; `10/10` alone is practising; `18/18, 15/18` is doing well; `2/2, 2/2` is practising, because that's under 10 answers; `2/8, 5/5, 5/5` is practising again.
- [x] Tests first: a finished round adds one row for each goal in it. Sending the result again adds nothing. An unfinished round adds nothing.
- [x] Tests first: after the game is deleted, the progress is the same (question 1). After the child is deleted, nothing is left (SAFE-3).
- [x] Tests first: another family's child is a 404, a child who's signed in gets a 403, and an unknown subject a 422.
- [x] Build it. Every play has at least one answer for its goal, so the 10 newest plays of a goal are always enough to read.

It was approved before Phase 4 was committed. So the table goes straight into Phase 4's migration (0007) instead of the column there, and nothing has to be moved.

### Task 2: The map (`frontend`)

**Files:** `frontend/src/features/syllabus/`, `e2e/progress.spec.ts`, [design.md](../design.md)

The page **What Aina learns in Maths** stays. Its flowers and plants now show how it's going.

- [x] Pictures at 390 px and 1440 px to the owner first (approved on 2026-12-28). The idea: a goal is a leaf until it's practised, a bud while practising, and in bloom when it's going well. In the big flower of a topic, a petal is pale, half painted, or full.
- [x] Tests first: each goal says its state in words, for a screen reader too. "Do this one together" has none.
- [x] Tests first: one sentence at the top says how it's going, such as "Aina is doing well at 7 things, is practising 9, and hasn't practised 27 yet." The owner approved it on 2026-12-28.
- [x] If the progress can't be loaded, the list still opens, and says that the marks are missing. It never shows "Not practised yet" when it doesn't know.
- [x] A goal says what its state was worked out from: "Practising: 9 of 18 right in the last 2 plays", or "Practising: 3 of 3 right so far" while there are fewer than 10 answers.
- [x] Tapping a goal opens **Make a game** with that goal picked (question 4). Back leads to the same goal. In another year's list nothing can be tapped, because a game is always for the child's own year.

### Task 3: The same marks when picking goals (`frontend`)

**Files:** `frontend/src/features/making/`

- [x] Tests first, then build: the goals in **Make a game** have the same marks, for the child the game is for (MAKE-11). Choosing the other child changes them.
- [x] Without a child chosen there are no marks.

### Task 4: Finish (lead, `qa`, `reviewer`)

- [ ] QA runs the test steps of CURR-7, CURR-11 and MAKE-11, and plays as a family for a week, with the clock moved on.
- [x] The reviewer reads the phase once, on a fixed copy, while QA works.
- [x] `make demo` gives Aina and Danish some progress, so the page isn't empty.
- [ ] `make check && make e2e`, then update [progress.md](../progress.md) and draft the steps for Phase 6.

## How you'll test this phase

1. Run `make demo`, sign in and open **What Aina learns in Maths**. Do you understand it without reading an explanation?
2. Enter as Aina and play a game twice. Make some mistakes the first time.
3. Go back as the parent. Is what you see what happened?
4. Tap a goal she hasn't practised, and make a game for it.
5. Delete a game she played. Her progress stays.

## QA and review log

| Task | Rounds | Real problems found | Tokens used |
|---|---|---|---|
| Tasks 1 to 3, with the password rule and the newest answer checks: `reviewer` | 1 | None serious. Five smaller ones, such as a result that arrived days late and counted as the newest play. All fixed. | 334,000 |
| Tasks 2 and 3: `qa` | 1 | None serious. Five small ones, such as "12 500" read aloud as two numbers, and stops of the Tab key behind the bottom bar. | 130,000 |
| The work itself: `frontend` 238,000, with the small fixes from Phase 4 | | | |
