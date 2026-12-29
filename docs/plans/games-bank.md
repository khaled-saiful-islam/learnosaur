# Games bank: ready-made games for every year

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** yes, 2026-12-29

The owner: "There will be a page called games bank where all the pre-generated games will be there. It will have year 1 - year 6 based games. We will save it in the db so that it will persist. This is the high level requirements, you can enhance it, make it more robust and practical. You can do it after the feedback."

It starts when [feedback 1](feedback-1-easier-and-fuller.md) is finished. After it comes the rest of [Phase 6](phase-6-three-more-subjects.md), and then the team stops (the owner, 2026-12-29). New tables in the database are part of what the owner asked for.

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

The owner, the same day: "you created so many games already, use those in there." So it starts with **106 games**: 88 from our trials and 18 written by the lead for shelves that were too thin. No new tokens. Every year, subject and level has at least two. Code checked each one by today's rules. The lead read every question, and `qa` solved the 641 that code can't prove without seeing our answers: all were the same. Then 84 were improved, because some could be guessed. No teacher has read them.

1. **From our trials:** they answered 40 different wishes for Maths and 29 for English, and most Maths wishes several times (counted on 2026-12-29). Maths has at least one game for every year and level already. English has none that's easy for Years 5 and 6. Those that pass today's checks go in, with 12 questions each. This costs no tokens.
2. **New ones for the gaps:** at least two games for each year, subject and level. That's 72 for Maths and English. What it costs is counted first, and the owner is asked if it goes over the limit (D-29).
3. **Science** joined on 2026-12-30, when it was switched on (D-30): 20 games by the lead, at least one for each year and level, 240 questions. `qa` solved them all without our answers, and all were the same. It still found so much to better that 72 of them changed, mostly because a reason gave away the answer of another question, or because Advanced was too easy. **Computing** has 20 games too, but the subject is off.

## Tasks

### Task 1: The bank itself (BANK-1, BANK-2, BANK-7, BANK-8)

- [x] Tables, the loader from files, and the list with filters and pages
- [x] The first games, from the trials: checked again, read, and written to files

### Task 2: The page (BANK-1, BANK-3, BANK-4, BANK-5)

- [x] The page, by the same rules as every page of feedback 1, with shelves for each topic
- [x] Looking inside and playing

How it was built ([design.md](../design.md#the-games-bank) has the look):

- **Two shelves at most, not one for each topic:** what's good for the child now, and the rest. With fewer than four games on either, it's one. A year has about 17 games in ten topics, so most of those shelves would have had one egg. The topic stands under each egg instead.
- **The server's pages aren't seen.** The page asks for all of them at once and turns its own. If a year ever has more than about 60 games, look at this again.
- **Code:** `frontend/src/features/bank/`. The shelf, the menu, dragging, the nests on a game's page and the try-out are the ones of the family's own games.
- **Tests:** the screen tests beside the code, and `e2e/games-bank.spec.ts`.

### Task 3: Into a nest (BANK-6)

- [x] A copy for the family, also by dragging, and "You have this one"

### Task 4: Full shelves (BANK-7)

- [x] Fill the gaps: 18 games written by hand, so no new tokens. Checked and read like the others
- [x] `qa` solves them without seeing our answers: every question that code can't prove, not only a third
- [x] `make check`, `make e2e`, and the lead shows the owner (2026-12-29)
