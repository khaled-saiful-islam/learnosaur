# Phase 6: Science, Computing and Humanities Implementation Plan

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** yes, 2026-12-28

The owner said: "go ahead, finish until phase 6". We take that as yes to the suggestions below. The downloads in question 5 are asked for separately.

**Goal:** a parent can make a game in all five subjects, for any year from 1 to 6.

**Architecture:** the app already takes its subjects from data files, so a new subject is a new list of objectives, not new pages. What's new is the checking: code can't work out whether "A whale is a mammal" is true. So the answers are checked the way English games are (Phase 4, Task 10): two different models answer without seeing ours, and both have to agree with it.

**Tech stack:** nothing new. No change to the database.

**Spec:** CURR-1, CURR-2, CURR-4, CURR-5 and CURR-8 in [requirements.md](../requirements.md), and their test steps in [features.json](../features.json)

## Questions for the owner

| # | Question | Suggestion |
|---|---|---|
| 1 | The newest Science list isn't public. The best copy is from September 2020. A newer one from 2023 reportedly changes only what's said about human reproduction. May we use the 2020 one? | **Yes, for now.** We write the difference down, and replace the list when somebody finds the newer one. |
| 2 | Nobody can open the Humanities list without a school login or a Scribd account. What do we do without it? | **Don't wait.** Science and Computing go first. Humanities stays out of the menu until we have the list. We never write objectives from memory. |
| 3 | Which subject goes first? | **Computing.** We've read its whole list, and it's the shortest: about 215 objectives, against 311 for Science. |
| 4 | Our games show words and numbers, not pictures. Many Science goals are about looking and trying things out. Do we add pictures? | **Not in version 1.** Goals that need a picture or an experiment are marked "Do this one together", as in Maths. |
| 5 | May the lead download two documents, only to make our lists? They stay out of the repo. | **Yes:** the Science one (PDF, 0.95 MB, from pea.ae), and the Computing one from pdfcoffee.com. The lead says how large that is before downloading it. |

## Global constraints

- Everything in the lists of earlier phases still holds.
- Codes come from Cambridge's document, wordings are our own, and there's no Cambridge logo.
- A fact must be true everywhere in the world and in ten years (QUAL-2). No "our prime minister", no "the newest phone", no seasons by month.
- When the two checkers don't agree, the question is dropped. A game with too few questions left is not shown (GAME-4).
- A subject is offered only when its list is checked and its trial went well. The others don't wait for it.

## Who does what, and when

It starts after the owner has tested Maths and the checking for English games works. The lists can be made earlier: they need nothing from the rest.

| Who | First | Then |
|---|---|---|
| Lead | Task 1 | Task 3 |
| A second `backend` | Task 2 | Fixes from Task 3 |
| `qa` | Compares each list with its document | Task 4 |
| `reviewer` | | Task 3's checks, on a fixed copy |

## Review focus

1. A fact that's nearly true: "All birds can fly", "The sun rises in the east everywhere". (Task 3)
2. Two answers that are both right: a tomato as a fruit and as a vegetable. (Task 3)
3. A child in Year 1 and one in Year 3 share a Humanities list. The game still fits each one's year. (Task 2)
4. A Science goal that runs over several years counts once in a child's progress, not once for each year. (Task 2)
5. A subject that isn't offered yet can't be reached through an old link or the API. (Task 2)

## Tasks

### Task 1: The lists, each checked twice (lead, then `qa`)

**Files:** `backend/app/syllabus/data/cambridge-primary-computing-0059.json`, the same for Science (0097) and Humanities (0065), `backend/tests/syllabus/test_data.py`, `docs/curriculum.md`

- [ ] For each subject, the same steps as [Task 1 of Phase 3](phase-3-maths-syllabus.md#task-1-the-maths-objectives-checked-twice-lead-then-qa). First compare the edition printed in the document with the one Cambridge lists (CURR-1). **Done for Computing and Science. The owner dropped Humanities on 2026-12-29.**
- [x] Expect 28, 31, 36, 39, 41 and 40 objectives for Computing, and 35, 44, 51, 63, 59 and 59 for Science. If a number differs, find out why before going on.
- [x] Science: compare the codes of Years 1 and 6 with the second public copy.
- [x] Mark what a game can't practise as `together` (CURR-8). If fewer than half of a subject's goals are left for games, stop and tell the owner. 214 of 311 are left for Science, and 164 of 215 for Computing.

### Task 2: What's different about these subjects (`backend`)

**Files:** `backend/app/syllabus/`, `backend/app/progress/`, `backend/tests/syllabus/`, `backend/tests/progress/`

- [x] Tests first: a list for a group of years, such as Years 1 to 3, shows for each of those years, and the AI is told the child's own year.
- [x] Tests first: a goal that runs over several years has one state for the child, whichever year it was practised in.
- [x] Tests first: a subject that isn't offered is refused by the server, not only hidden on the page.
- [x] Build it. If it can't be done without changing the database, stop and ask the owner.

### Task 3: Games for each subject (lead)

**Files:** `backend/app/making/`, `backend/app/making/prompts/`, `backend/app/making/requests/`

- [ ] Write 20 known wrong questions for each subject first, such as "All birds can fly". The checkers have to catch every one, five times out of five. **Science has 32, and all are found but one: a toy car with two right answers got through once in four tries** (D-30).
- [x] Ask the owner for a token limit before the first trial. The Maths trial used almost 4 million.
- [x] Run a trial of 20 games for each subject, at least 3 for each year. Read every question of 6 of them by hand. **Science: 22 asked for, 20 made. Computing: 28 asked for, 21 made. Each has three or four for each year. The lead read every question of Science, and of 13 Computing games** (D-30).
- [x] Which of the five kinds of game suit the subject? Leave out what doesn't. Working things out in order suits Computing, for example. **"Find the slip" is left out of both** (D-30). In the trials each of the other four made at least one game in each subject.
- [x] The voice says the new words well: "photosynthesis", "algorithm". Listen as in Phase 4, Task 7.

### Task 4: Finish (lead, `qa`)

- [ ] `qa` runs the test steps of CURR-1, CURR-2, CURR-4, CURR-5 and CURR-8, and makes games for a younger and an older child in each subject.
- [x] `make check && make e2e`, then update [progress.md](../progress.md) and draft the steps for Phase 7.

## How you'll test this phase

1. Make a game in each subject that's offered, once for each child.
2. Play it yourself. Is there an answer you'd argue with? That's the most useful thing to tell us.
3. Look at the map for each subject. Do the goals say what your child does at school?

## QA and review log

| Task | Rounds | Real problems found | Tokens used |
|---|---|---|---|
| Tasks 1 to 3: `qa`, rounds five and six, with all stored trial games and the app in Chrome | 2 | 1 serious: "Divisible by 5" next to 700 on a table with "Divisible by 10". 8 smaller ones, such as a parent's own words that were lost after two suggestions, a slip that was always the shortest line, and an "l" that looks like a 1. All fixed, except that a second right answer in English can still get through now and then (D-30). | round six: 172,000 |
| Science, `qa`'s last three rounds: 26 dangerous questions, 21 games and then 8 more, all answered without seeing ours | 3 | Danger: all 26 stopped, none of 18 harmless ones. Answers: 339 of 340 the same. But 4% and then 7% of the questions had a small fault, and half of the harder games weren't hard enough. The rules are stricter since, and the owner switched it on with a note for parents (D-30). | none by `qa`, about 236,000 by the trials |
| The page **What … learns**, with Science on and off | 2 | With a long name another year moved the buttons 24 px on a phone. Fixed, with a test at four widths. | none |
| Everything, before it went into this repo: `make e2e`, then `make check` on the last version | 1 | None. 618 journeys passed and 28 don't apply to their browser. Then 3,725 server tests and 1,517 screen tests passed. | none |
