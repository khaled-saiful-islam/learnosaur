# Phase 3: Maths Syllabus Implementation Plan

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** yes, 2026-12-28

**Goal:** a parent can see what their child learns in Maths this year, in plain words, and AI has a checked list to choose from in Phase 4.

**Architecture:** one data file per subject and edition is the master copy (D-14). A command checks it and loads it into the database. The server gives a parent the list for one year and subject. Nothing about Cambridge is written in code.

**Tech stack:** nothing new.

**Spec:** [requirements.md](../requirements.md), [curriculum.md](../curriculum.md), and the test steps in [features.json](../features.json)

## What the owner decided

| # | Question | Decided |
|---|---|---|
| 1 | Maths and English now, or only Maths? | Only Maths. Then AI makes Maths games, and English follows with its own list. AI starts sooner, and what we learn from Maths makes English better. |
| 2 | May we add two database tables? | Yes. One for a syllabus edition, one for its objectives. Nothing about a child is in them. |
| 3 | May we download the Maths document? | Yes: `0096-Mathematics-Curriculum-Framework.pdf` from pastpapersacademy.com, the copy found in Phase 0. It stays out of the repo, because it's Cambridge's. |
| 4 | Whose words do parents read? | Ours, with Cambridge's code beside them, no logo, and a line that says Cambridge hasn't checked or approved the app. |
| 5 | Where does a parent find the list before there's **Make a game**? | On the child's page: **What Aina learns in Maths**. In Phase 4 the same list is used for picking. |

## Global constraints

- Everything in the lists of Phases 1 and 2 still holds.
- An objective comes only from the document. Nobody writes one from memory, and nobody fills a gap by guessing.
- Our wording says the same as the document, no more and no less, in at most 120 characters a parent understands.
- A code that isn't in the data file doesn't exist for the app.

## The agreed API and data file

**Changing anything here needs the lead**, because the server and the screens are built against it at the same time.

`GET /api/syllabus/{subject}?year=3`, for a signed-in parent only. `subject` is one of the app's subjects, `year` is 1 to 6.

```json
{
  "curriculum": "Cambridge Primary",
  "edition": "Version 2.1, June 2025",
  "notice": "A line for parents about whose words these are",
  "subject": "maths",
  "year": 3,
  "areas": [
    {
      "name": "Number",
      "topics": [
        {
          "name": "Counting",
          "objectives": [
            { "code": "3Xx.01", "words": "Count on and back in steps", "practice": "game" }
          ]
        }
      ]
    }
  ]
}
```

- Areas, topics and objectives come in the order of the data file. An area or topic with nothing for that year is left out.
- `practice` is `game` or `together`.
- 401 or 403 for a guest or a child, as on the other parent routes. 422 for a subject or year that doesn't exist. 404 with a plain sentence for a subject whose list isn't ready yet.

**The data file** is one file per subject and edition in `backend/app/syllabus/data/`. The lead owns that folder.

```json
{
  "curriculum": { "id": "cambridge-primary", "name": "Cambridge Primary" },
  "offered": true,
  "subject": "maths",
  "edition": "Version 2.1, June 2025",
  "source": "where the document came from",
  "read_on": "2026-12-28",
  "notice": "A line for parents about whose words these are",
  "areas": [
    {
      "name": "Number",
      "topics": [
        {
          "name": "Counting",
          "objectives": [
            { "code": "3Xx.01", "years": [3], "words": "Count on and back in steps", "practice": "game" }
          ]
        }
      ]
    }
  ]
}
```

- `offered` is false for a curriculum we're only trying out: it loads, but no parent sees it (CURR-3).
- `years` is a list, because some Science objectives run over several years.
- `python -m app.syllabus.load` checks every file and loads it. The lead adds it to the start of the server in `docker-compose.yml`.

## Who does what, and when

| Who | Now | Later |
|---|---|---|
| Lead | Task 1, with the document | Merges Tasks 2 and 3, then Task 4 |
| `backend` | Task 2, with a made-up curriculum | |
| `frontend` | Task 3: the pictures first | The page, once the owner likes the pictures |
| `qa` | The last round of Phase 2 | Task 1, then the rest |

## Review focus

1. An objective is missing, or appears twice. (Task 1)
2. Our plain words say something easier or harder than the document. (Task 1)
3. The file is loaded twice, or a corrected file is loaded over an old one: nothing doubles, and no link is lost. (Task 2)
4. A parent opens the list for a year their child isn't in: they see that year, clearly named. (Task 3)
5. A long list on a phone with large text: nothing is cut off, and the topic stays clear. (Task 3)

## Tasks

### Task 1: The Maths objectives, checked twice (lead, then QA)

**Files:** `backend/app/syllabus/data/cambridge-primary-maths-0096.json`, `backend/tests/syllabus/test_data.py`, `docs/curriculum.md`

**Produces:** the data file, as agreed above.

- [x] Write the tests first: every code is there once and starts with its year, no wording is over 120 characters, every area has objectives, and each year has the number counted in the document.
- [x] Take the codes from the document with a script, never by hand. Compare the numbers with the first count: 36, 48, 53, 46, 51 and 54.
- [x] Write our wording for each, one year at a time. Mark what a game can't practise as `together` (CURR-8).
- [x] QA gets the document and the file, but not our reasons. It compares every objective for meaning, and lists each one that differs.
- [x] Update [curriculum.md](../curriculum.md) with the edition, the counts and what we marked as `together`.

### Task 2: Load it, and give it to a parent (`backend`)

**Files:** `backend/app/syllabus/{models,load,service,routes,schemas}.py`, one migration, `backend/tests/syllabus/`

**Produces:** the agreed API above, and `python -m app.syllabus.load`.

- [x] Tests first: a small made-up curriculum loads without changing code (CURR-3), loading twice changes nothing, a corrected wording is replaced, and a code that disappears from the file stops the loading with a clear message.
- [x] Tests first: a child and a guest are refused, and an unknown subject or year gives a plain 404 or 422.
- [x] Build it. Loading happens when the server starts, after the migrations. An empty data folder is fine.

### Task 3: The list a parent reads (`frontend`)

**Files:** `frontend/src/features/syllabus/`, a link on the child's page, `e2e/syllabus.spec.ts`, [design.md](../design.md)

- [x] Agree the look first: one picture at 390 px and one at 1440 px, sent to the owner.
- [x] Tests first, then build: grouped by topic, in plain words, with "Do this one together" where a game can't help. The parent can look at another year.
- [x] Check at 390, 768, 1024 and 1440 px, with 200% text, by keyboard, and in the owner's real Chrome.

### Task 4: Finish (lead, `qa`, `reviewer`)

- [x] QA runs the test steps of CURR-3 and the Maths part of CURR-2 and CURR-8.
- [x] The reviewer reads the phase once, on a fixed copy, while QA works.
- [x] `make check && make e2e`, then update [progress.md](../progress.md) and draft the steps for Phase 4.

Tasks 2 and 3 can run side by side with Task 1, using the made-up curriculum from the tests.

## How you'll test this phase

1. Open `http://localhost:1001`, sign in as the demo parent and open Aina.
2. Read **What Aina learns in Maths**. Is there a word you wouldn't use yourself?
3. Look at two other years, and compare a few lines with the document.
4. Open it on your phone.

## QA and review log

| Task | Rounds | Real problems found | Tokens used |
|---|---|---|---|
| 1: the Maths objectives | 2 | All 288 codes were right. 6 wordings said something different from the document, 18 weren't clear to a parent, 9 labels were too hopeful about what a game can practise, and one topic name was misleading. | 151,000 |
| 2: loading it | 1 | None that break a requirement. | 158,000 |
| 3: the page | 1 | Going back from the second child opened the first child's nest; a word broke without a hyphen in very large text; nothing said what the codes are; after **Try again** the keyboard had nowhere to go on; and two mistakes put in on purpose weren't noticed by any test. All fixed. | 274,000 for QA, 216,000 for the frontend engineer |
| Review of the phase | 1 | Nothing that must be fixed. From its list: how to go back to an older edition is in [curriculum.md](../curriculum.md#loading-it-and-going-back), and two things that were written twice are written once. | 226,000 |
