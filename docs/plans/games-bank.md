# Games bank: ready-made games for every year

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** yes, 2026-12-29

The owner: "There will be a page called games bank where all the pre-generated games will be there. It will have year 1 - year 6 based games. We will save it in the db so that it will persist. This is the high level requirements, you can enhance it, make it more robust and practical. You can do it after the feedback."

It starts when [feedback 1](feedback-1-easier-and-fuller.md) is finished. New tables in the database are part of what the owner asked for.

**Goal:** a parent who has two minutes finds a good game for their child, without waiting for AI.

## What it does

| ID | What | From |
|---|---|---|
| BANK-1 | A page **Games bank** in the parent's area, with ready-made games for Years 1 to 6. | Owner |
| BANK-2 | The games are in the database and stay there. They come from files in this repo, so every server has the same ones, and loading them again changes nothing. | Owner; the files are the lead's |
| BANK-3 | It opens on the year of the child whose nest is open. The parent can choose any year, subject and level, or type a word, and turns pages. | Lead |
| BANK-4 | **Good for Aina now** comes first: games for goals she hasn't practised yet, or is still practising. | Lead |
| BANK-5 | The parent can look inside a game and play it before taking it. | Lead |
| BANK-6 | **Put in a nest** gives the family its own copy, which they can change, share and delete like any other. It doesn't count towards the 10 new games a day. A game they have already says so. | Lead |
| BANK-7 | Only games that passed every check, and that two people of the team have read question by question, go in. A game with a mistake can be taken out of the bank for everybody. Copies stay. | Lead |
| BANK-8 | Children never see the bank, only what their parent shares (SHARE-2). | Lead |

## Where the games come from

1. **From our trials:** they answered 40 different wishes for Maths and 29 for English, and most Maths wishes several times (counted on 2026-12-29). Maths has at least one game for every year and level already. English has none that's easy for Years 5 and 6. Those that pass today's checks go in, with 12 questions each. This costs no tokens.
2. **New ones for the gaps:** at least two games for each year, subject and level. That's 72 for Maths and English. What it costs is counted first, and the owner is asked if it goes over the limit (D-29).
3. **Science and Computing** join when they're switched on.

## Tasks

### Task 1: The bank itself (BANK-1, BANK-2, BANK-7, BANK-8)

- [ ] Tables, the loader from files, and the list with filters and pages
- [ ] The first games, from the trials: checked again, read, and written to files

### Task 2: The page (BANK-1, BANK-3, BANK-4, BANK-5)

- [ ] The page, by the same rules as every page of feedback 1, with shelves for each topic
- [ ] Looking inside and playing

### Task 3: Into a nest (BANK-6)

- [ ] A copy for the family, also by dragging, and "You have this one"

### Task 4: Full shelves (BANK-7)

- [ ] Count what the gaps cost, ask the owner if needed, then make, check and read them
- [ ] `qa` reads a third of them without knowing what we think of them
- [ ] `make check`, `make e2e`, and the lead shows the owner
