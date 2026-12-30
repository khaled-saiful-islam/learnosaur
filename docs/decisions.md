# Decisions

What was decided, by whom and why. Add new entries at the bottom. If a decision changes, keep the old entry and mark it "Replaced by" with the new ID.

| ID | Date | Decision | Status |
|---|---|---|---|
| D-1 | 2026-12-27 | The app is called Learnosaur | Decided by owner |
| D-2 | 2026-12-27 | It's a new product, not built on Mentora | Decided by owner |
| D-3 | 2026-12-27 | Cambridge Primary first, Years 1–6 | Decided by owner |
| D-4 | 2026-12-27 | Five subjects | Decided by owner |
| D-5 | 2026-12-27 | Games are practice only | Decided by owner |
| D-6 | 2026-12-27 | Parents play before they share | Decided by owner |
| D-7 | 2026-12-27 | Parents start from a topic or a prompt, and set the level | Decided by owner |
| D-8 | 2026-12-27 | AI fills tested game types instead of writing game code | Decided by owner |
| D-9 | 2026-12-27 | React, FastAPI and Postgres | Decided by owner |
| D-10 | 2026-12-27 | The repo is set up so an AI agent or new developer can take over | Decided by owner |
| D-11 | 2026-12-27 | First-language English first; second-language English later | Decided by owner |
| D-12 | 2026-12-27 | Use the latest public copies of the syllabus | Decided by owner |
| D-13 | 2026-12-27 | Parents can pick learning objectives, but don't have to | Decided by owner |
| D-14 | 2026-12-27 | Curriculum is kept as checked data files, loaded into the database | Decided by owner |
| D-15 | 2026-12-27 | Any session can stop, and a new one can continue | Decided by owner |
| D-16 | 2026-12-27 | A lead builds and a separate QA checks, using subagents | Decided by owner |
| D-17 | 2026-12-27 | Cut-paper look, with games as eggs and children as nests, in the Meadow colours | Decided by owner |
| D-18 | 2026-12-27 | The app sends no emails until just before launch | Decided by owner |
| D-19 | 2026-12-27 | A separate reviewer reads the code at set points | Decided by owner |
| D-20 | 2026-12-28 | A saved password doesn't count: it has to be typed or pasted | Lead's choice, owner told |
| D-21 | 2026-12-28 | Every key comes in two halves, and the page has to be there to take one | Lead's choice |
| D-22 | 2026-12-28 | Children enter from the sign-in page too, with their PIN | Decided by owner |
| D-23 | 2026-12-28 | ILMU is our AI, for the voice as well as for making games | Decided by owner |
| D-24 | 2026-12-28 | Signing out keeps the children's nests on the device | Replaced by D-31 |
| D-25 | 2026-12-28 | Maths first, then AI makes Maths games, then English | Decided by owner |
| D-26 | 2026-12-28 | How making games works: limits, what we keep, and what we may use | Decided by owner |
| D-27 | 2026-12-28 | Which AI models write and check games | Decided by lead, after a trial |
| D-28 | 2026-12-28 | Progress, more AI trials, and two limits | Decided by owner |
| D-29 | 2026-12-29 | On to English and Phase 6, with 8.5 million tokens in all | Decided by owner |
| D-30 | 2026-12-29 | How we check answers that code can't work out, and which subjects are on | Decided by lead, after a trial |
| D-31 | 2026-12-29 | One door, and nothing about the children before a PIN | Decided by owner |
| D-32 | 2026-12-29 | A game has 10 to 12 questions, and a parent can delete any of them | Asked by owner, details by lead |
| D-33 | 2026-12-29 | Suggest an idea: AI writes a new one each time, and code does if AI is silent | Asked for by owner, details by backend |
| D-34 | 2026-12-29 | The Games bank: files in this repo, and a copy for each family | Asked for by owner, details by lead |
| D-35 | 2026-12-30 | The code is public on GitHub, under the MIT licence | Asked for by owner, licence by lead |

## D-1 Name

**Why:** the owner wanted a name that shows playing and learning together and works worldwide. It also gives the app a natural dinosaur mascot.
**Watch out:** the domain, app stores and trademarks haven't been checked.

## D-2 A new product

Mentora is the owner's earlier teacher and student app, which has learning games. Use it for inspiration only: don't copy its code or depend on it.

## D-3 Cambridge first

**Why:** the app is for a global audience. The Malaysian curriculum was in the first idea and comes later, so curriculum data must stay separate from code.

## D-4 Five subjects

The owner agreed to Maths, Science and English and asked for two more. Computing and Humanities were suggested because their content should suit sorting, matching and ordering. The owner approved them on 2026-12-27, before anyone had read their objectives. If either doesn't suit games, suggest a swap.

## D-5 Practice only

**Alternative:** teach the topic first, then practise. The owner chose practice only for version 1.

## D-6 Parents play first

**Why:** the parent decides whether a game is playable and suitable before a child sees it.

## D-7 Topic or prompt, plus level

Parents can pick from the syllabus or write a prompt. **Suggest an idea** helps those who don't know what to write (it was called "Suggest a prompt" until D-33). Levels are Easy, Medium and Advanced.

## D-8 AI fills tested game types

**Alternatives**

- **AI writes each game's code:** more variety, but unreliable. When Mentora tried this, only about one build in three passed, after 4–6 minutes each.
- **AI fills game types we built and tested:** fewer styles, but every game works, builds quickly and can be checked for wrong answers.

**Choice:** the second. Variety grows as we add game types.

## D-9 Tech stack

**Choice:** React with TypeScript for the app, FastAPI (Python) for the server, Postgres for data, all run in Docker. Games are built in React with animation, not a game engine.
**Why:** another app of the owner already uses a similar stack, and Python can work out maths answers itself.

**Alternatives**

- **Next.js + Postgres:** one language, but new to the owner and weaker for long AI jobs.
- **Flutter + FastAPI:** best for app stores, weaker on the web, which is version 1.

The AI model stays easy to swap. ILMU and at least one other model get the same test requests, and the choice is made on accuracy, speed and cost.

## D-10 Repo set up for agents and new developers

The owner wants this to be an example project: everything documented, and following good agentic coding practice. How that was done, and why, is in [how-we-work.md](how-we-work.md).

## D-11 First-language English

Cambridge has two separate subjects: English (0058) for first-language speakers, and English as a Second Language (0057). Version 1 uses 0058. Many families worldwide will want 0057, so it's a strong candidate for the next subject.

## D-12 Public copies of the syllabus

**Alternative:** wait for official documents from Cambridge, which need a school login. The owner chose to use the latest copies found on the web.
**Watch out:** the copies are unofficial, and permission for commercial use is still unconfirmed.

## D-13 Optional learning objectives

**Why:** parents should be able to aim a game at something their child needs, then check progress on it. Making it compulsory would slow down a parent who just wants a quick game.
**What follows:** a game made without picking still needs an objective behind it, or the progress view would have gaps. The app links one itself (MAKE-13).

## D-14 How the curriculum is stored

- One data file per subject and edition is the master copy, reviewed like code. A loaded copy in the database links objectives to games and progress.
- Each objective has a code, a list of years, an area, our own wording, "game" or "do together", and its source edition.
- The app looks objectives up by year and subject. AI must choose from that list, and any code not on it is rejected.
- A new edition is added beside the old one, with old codes matched to new ones, so games and progress are kept.

**Alternative:** AI search over the full documents (RAG). It could pick the wrong objective, and each year of a subject has only about 30 to 105, so a plain lookup is enough.

## D-15 Sessions can be switched at any time

**How:** the project works out its own state. `scripts/resume.py` reads the ticked steps in the plans, the feature list and git, so it can't go out of date the way hand-written notes do. Claude Code runs it at the start of every session.
**What it needs:** steps ticked as they're finished, a commit after every task, and every owner decision written down at once.

## D-16 Team: lead and QA

**How:** the main session is the lead. It plans, builds, fixes and commits. A separate QA subagent (`.claude/agents/qa.md`) checks every task before it's committed, and can't edit code.
**Why:** someone who didn't write the code catches what its author misses. Subagents keep all progress in our files, so sessions can still be switched.

**Alternatives**

- **Separate backend and frontend engineers from the start:** in Phase 1 the screens depend on the server, so one would mostly wait. We try this in Phase 4, where the AI work and the screens can be built side by side.
- **Agent teams:** experimental, use more tokens, and teammates stop when a session ends.

**Where the roles are written:** the lead's is in `AGENTS.md`, because the main session reads that file. The helpers' are in `.claude/agents/`. Team lead and tech lead are one role: two would add handovers without a second pair of eyes, which QA already gives.

**Changed by the owner on 2026-12-27:** `backend` and `frontend` aren't kept for Phase 4 any more. The lead plans ahead and brings them in without being asked, whenever approved work can safely go on side by side. The owner had to suggest it once, and doesn't want to again. How it works is in [how-we-work.md](how-we-work.md#8-running-the-team).

**Review it:** note the bugs QA finds and the extra usage in Phase 1. If QA doesn't earn its cost, drop it.

## D-17 The look

**Choice:** the app is a place with eggs and nests, drawn like cut paper, in soft greens. The full rules are in [design.md](design.md).
**Why:** the owner asked for something artistic and elegant that doesn't look like other AI apps and is easy on the eyes.

**Alternatives the owner saw**

- **Glossy cartoon shapes with 3D buttons:** looked like an ordinary children's app.
- **The same drawings on a strong pink sky:** hard on the eyes.
- **Lagoon (soft blue) and Apricot (warm):** the other two calm versions. Their values are in git, in commit 3cbcf00.

## D-18 No emails yet

The owner's words, when asked about confirming a parent's email: "email: dont need now".
**How it was read:** the email check and "forgot password" both need an email service, so both wait until Phase 7. If the owner meant only the email check, password reset can come back sooner.
**What follows:** until then, a parent who forgets their password can't get back in, and sign-up has to say on screen when an email already has an account. Neither is acceptable for a public launch.

## D-19 A code reviewer

**How:** `.claude/agents/reviewer.md` reads the code with fresh eyes and can't edit it. In Phase 1 it was going to run twice, after Tasks 5 and 9. On 2026-12-27 the owner chose one review instead, after Task 9: building stops, the server and the screens are both reviewed, the problems are fixed, and only then does new work start.
**Why:** the owner asked who reviews the lead's code. QA checks that the app works and is safe, but not whether the code is simple and easy to continue.

**Alternative:** a review after every task. It would add about as much usage as QA already does, for code that's still changing.

**Reviewed on 2026-12-28:** the two reviewers used about 530,000 tokens, against about 3.4 million for all of QA in Phase 1. They found a serious way into the parent area that QA had missed, and 10 improvements. The lead's advice: keep one review at the end of each phase.

## D-20 A saved password doesn't count

**How:** the parent's password has to be typed or pasted, everywhere it's asked for. If the browser fills it in, it's cleared and the page says why. That includes a password the browser suggests at sign-up: the parent would have to type it later without knowing it.
**Why:** a browser fills in a saved password for anyone. QA got into the parent area as a child without typing anything (ACC-10).
**What it costs:** parents type or paste their password when they sign in on a new device, which is about once a year, and each time they come back from the children's area.

**Alternatives**

- **Only on devices that children use:** we can't tell which those are. A child can sign a device out by creating an account of their own, and then it looks like anybody's.
- **Turn it off with `autocomplete="off"`:** browsers ignore that for passwords.

**Status:** the lead's choice, made on 2026-12-28 to keep a confirmed rule. The owner has been told and can change it.

## D-21 Every key comes in two halves

**How:** when a parent signs up, signs in or opens the parent area, or a child types a PIN, the server makes a key in two halves. One is an ordinary cookie, which the browser stores by itself. The other comes in the reply, and `useOpenArea` stores it only if they never left that page and it's in front. The server opens an area only for both.
**Why:** on a slow line a parent can tap **Open** and then go back, or to another site. The browser stores the cookie anyway, even for a page nobody is looking at, so the parent area opened later by itself, maybe in a child's hands (ACC-10). Until 2026-12-29 a child's key was one half, and QA got into a child's area without a PIN the same way: type it, go back, and let the next person tap **Children**.

**Alternatives**

- **Drop the request, or lock the area again, when someone leaves:** this was the first fix. QA found three ways round it, because the page can't stop the browser from storing a cookie.
- **Ask the page to confirm before opening:** the reply to that question can be just as late.

**What counts as leaving:** another page, another site, or another tab or app for more than a minute (`ui/onLeave.ts`). A typed password is emptied then too.
**Pages that come back:** browsers can keep a page alive after someone opens another site, and Back shows it exactly as it was, with a typed password or a family's names. Ours is hidden as they leave, and loads again from the start (`ui/startAgain.ts`).
**Watch out:** anything new that opens an area must go through `useOpenArea` and `start_session`. Whoever leaves too early has to type their password or PIN again.

## D-22 Children enter from the sign-in page too

**In the owner's words:** the login has a section where children log in with their PIN. Children can't play in the parent's profile. Parents can play or view the games after they're made.
**How:** the nests of the family's children stand on the sign-in page, in place of a drawing. Tapping one opens the same PIN page as **Who's playing?**
**Limit:** a PIN has only 4 digits, so many families share the same one. The device has to know the family first, so a parent still signs in once on each device (ACC-9). Until then the section says so, and shows no names.

## D-23 ILMU is our AI

**What:** [ILMU](https://api.ilmu.ai/v1), reached the same way as OpenAI's API. The owner gave the key; it's only in `.env`, never in code or docs.

| For | Model |
|---|---|
| Writing games (Phase 4) | `ilmu-v3.1` |
| Quick, small jobs (Phase 4) | `ilmu-mini-v3.3` |
| Reading aloud (Phase 2) | `ilmu-tts-v2.1`, with `voice_1`, a warm voice, slowed to 0.8 |

**This replaces** the answer to question 1 of the Phase 2 plan, which was the device's own voice. That voice is now the spare, for when ILMU can't be reached.
**It gets words only.** ILMU's voice knows many languages: a bare "14" came out in Malay, and so did "3 × 4". So the server turns every number and sign into English words first (`backend/app/voice/words.py`). We checked all 371 texts of the sample games by letting ILMU's speech-to-text model write down what it heard. It has a light Malaysian accent: "thirty" sounds like "terti".
**Games made by AI** have fractions, times, units and money too. We listened to 67 hard phrases (`python -m tests.voice.listen`) and changed what sounded wrong:

- From sevenths on, the voice swallows the end, so 3/8 is "three over eight". Halves to sixths keep their names.
- "One metre" became "one mitra", and "five pence" became "five pencils". So the voice gets "meter" and "five pennies". What's on the screen stays the same.
- 2:30 is "two thirty", never "half past two", because that may be the answer the child has to find.

**A sound goes** when its game or its account is deleted. If the database is too slow at that moment, it goes a few minutes later.
**Reading aloud:** the server asks for each piece of text once and keeps the sound, so playing again costs nothing. It only reads words from a game the person may play. ILMU never gets a child's name (SAFE-4).

## D-24 Signing out keeps the children's nests

**What happened:** the owner signed out, found no nests on the sign-in page, and asked why children have to log in with an email. They never do, but that page showed only the parent's form.
**Decided:** after **Sign out**, the nests stay and a PIN opens them. The parent's email and password are behind **For parents**, so a child doesn't see them. On a device that doesn't know the family yet, the form is open, because nothing else can be done there.
**A borrowed device:** **Forget this device** takes every name off it. Only the parent can tap it, so a child can't lock everyone out.
**Safe because:** the parent area still needs the password, and after 5 wrong PINs entry pauses for a minute (ACC-7). It's the same as handing the device over with **Children's area**, so both use one request to the server.
**Not chosen:** the parent's email with the child's PIN on any device. A young child would have to type an email, and anyone who knows it could guess PINs from anywhere.

## D-25 Maths first, then AI, then English

**Asked:** the owner wanted to know when AI starts, and approved this on 2026-12-28.
**Decided:** Phase 3 records only the Maths syllabus. Phase 4 then lets AI make Maths games, and English follows at the end of Phase 4 with its own list. What we learn from Maths makes English better.
**Also approved for Phase 3:**

- Two database tables: one for a syllabus edition, one for its objectives. Nothing about a child is in them.
- Downloading `0096-Mathematics-Curriculum-Framework.pdf` from pastpapersacademy.com. It stays out of the repo, because it's Cambridge's.
- Parents read our own words, with Cambridge's code beside them, no logo, and a line saying that Cambridge hasn't checked or approved the app.
- The list is on the child's page: **What Aina learns in Maths**. In Phase 4 the same list is used for picking.

## D-26 How making games works

**Asked:** seven questions in the [Phase 4 plan](plans/phase-4-make-games-with-ai.md). The owner approved the plan with every suggestion on 2026-12-28.
**Decided:**

- **Ten games:** each one comes back 24 hours after it was made. We don't know where a family lives, so we don't know when their midnight is. Making a game again counts too.
- **The prompt is kept with its game,** without the children's nicknames, and goes when the game goes.
- **Right answers per learning goal** are kept for each play, in one new column. The progress map in Phase 5 needs them. It's a play result, which SAFE-1 allows.
- **Two database tables:** one for each build (what was asked, how it went, the model, the tokens), one that links a game to its goals. Nothing about a child is in them.
- **Trials** may use up to 3 million ILMU tokens in this phase. Ask before going over.
- **English:** `0058-English-Curriculum-Framework.pdf` may be downloaded from pastpapersacademy.com. It stays out of the repo, because it's Cambridge's.
- **The owner tests Maths** before English games start.

## D-27 Which models write and check

**What:** all from ILMU (D-23). The fixed requests are in `backend/app/making/requests/`, and `python -m app.making.trial` runs them again after a change.

| Job | Model | Why |
|---|---|---|
| Understand the parent's words | `ilmu-v3.1` and `ilmu-glm-5.3-flash`, at the same time | Alone, each let one unsuitable request through out of 30. Together: none. Either can say "unsuitable". Any other refusal needs both, because one of them refused a good request at random. |
| Write | `ilmu-v3.1` | `ilmu-glm-5.3` ran out of time in 4 of 10 games. |
| Check | `ilmu-glm-5.3`, and `ilmu-glm-5.3-flash` if it takes too long | In a set of real games with 14 known faults, run twice, the first found 27 of 28 and dropped nothing good. The second found about 7 in 10. `ilmu-v3.1` called most good reasons wrong. |

**Code comes first.** It works out sums, fractions, times, units and order by itself. A model answers only what code can't, without seeing the writer's answer. Code also does what a writer can't keep track of: it puts cards in order, and splits pairs over several tables so that no two answers fit at the same moment.

**The numbers**

| | Good enough | 40 games, first checker | The same 40, final checker | 12 more, all Advanced |
|---|---|---|---|---|
| Games made | 9 of 10 | 37 of 40 | 35 of 40 | 11 of 12 |
| Half ready within | 40 s | 24 s | 19 s | 25 s |
| 9 of 10 ready within | 75 s | 35 s | 35 s | 43 s |
| Tokens for a game | | about 8,400 | about 11,700 | about 13,800 |

- **35 of 40 was just under the mark,** so the lead looked at each of the five. Four came through after these changes: a third round if there's still time, clearer examples, and a writer that hears when its whole answer couldn't be used. One still doesn't: "which numbers can be divided by 3, 6 or 9" as a sorting game, refused four times. The parent is asked to pick another kind of game.
- **Read by the lead, an AI too:** all 61 games made with the final checker, every question. No answer that we call right was wrong. What the checks had let through, and code now catches:
  - Two right answers: "78 days: 11 weeks 1 day", with "10 weeks 8 days" as a wrong choice.
  - Nests that overlap: 30 in "Divisible by 10", next to "Divisible by 2".
  - Questions that show their answer: "How many weeks and 2 days in 30 days?", or a slip that's the only line written in another way.
- **One Advanced game left its year:** half of 50 in Year 1, which works up to 20. The writer and the checker now get the numbers of Years 1 to 3, and the game made again stayed below 20. The other 20 Advanced games were within their year.
- **All 3,977 questions of every trial went through today's code once more,** which costs no tokens. It drops 79, and each of those deserves it.
- **Then QA made games in the app with the real AI,** and found four kinds of fault that the lead had missed. All four are fixed:
  - "4 + ?" with 6, under a title that didn't say 10. Now a gap needs its whole sum, and two plain numbers need a title that says what joins them.
  - "Smallest first" for January, February and March. Now only "Start with January" is allowed, and code checks the order.
  - Nests that were only the names of three goals, so "5:00" showed where it goes. Such a game is thrown out.
  - "A shape with 4 equal sides" with "diamond" as a wrong choice. The checker now judges each choice by itself: on that question it was right 5 times out of 5, instead of 3.
- **All 40 once more after these changes:** 38 made, half within 22 seconds, 9 of 10 within 46, the slowest after 102. About 12,550 tokens for a game, and 31 of them needed only one round. The lead read all 739 questions and found no wrong answer. The two that weren't made: "find the slip" for adding without carrying in Year 2, and matching equal fractions in Year 3. A few faults in style were put right afterwards, such as sums outside the times tables. No person has read the games yet.
- **Refused more than once:** a kind of game that doesn't suit the goal, such as matching equal fractions in Year 3, where few pairs exist. The parent is told to pick another kind, and it doesn't count towards the ten.

## D-28 Progress, more AI trials, and two limits

**Asked:** four questions, on 2026-12-28. The owner said yes to all four.
**Decided:**

- **Phase 5 may start,** with the four suggestions in [its plan](plans/phase-5-progress.md): progress stays when a game is deleted, "Doing well" is 8 of every 10 right over at least 2 whole plays, the same game twice counts as 2 plays, and tapping a goal makes a game for it. It has one new database table: for each play and goal, how many were asked and how many were right.
- **ILMU tokens for trials:** 1 million more, so 4 million in all. Ask before going over.
- **`pytest-xdist` for the server tests,** so six workers share them. It's only for tests, never in the app.
- **At most 30 tries in 24 hours** for each parent, next to the ten games. A try is every game they ask for, also one that's refused or fails, because each one costs tokens.
- **Wrong passwords on a linked device pause only that device.** Until now ten of them stopped the parent signing in anywhere for 15 minutes, so a child with a tablet could lock their parent out. Guessing from a device that isn't linked still pauses that email everywhere. Each linked device has ten tries in 15 minutes, and all other devices share ten for an email.
  - **Accepted:** someone holding a linked tablet gets 20 tries in 15 minutes: its own ten, then the shared ten without its cookie. Without the cookie, nobody can tell it from the parent's new phone.
  - **Accepted:** someone holding a linked device can check a guess at the parent's email, by seeing whether ten wrong passwords there also pause another device.
  - **Stays so:** a stranger, or a child in a private window, can still pause the email everywhere, the linked devices too. The owner was asked about it and said to leave it.

## D-29 On to English and Phase 6

**Asked:** the owner restarted the work on 2026-12-28 at 18:14 with "go ahead, finish until phase 6", and answered two questions on 2026-12-29.
**Decided:**

- **English games don't wait** for the owner's own test of Maths any more. This replaces the last point of D-26.
- **Phase 6 is approved** with the suggestions in [its plan](plans/phase-6-three-more-subjects.md): Computing first, the 2020 edition for Science, no pictures, and Humanities waits until somebody can give us its list.
- **ILMU tokens:** 2.5 million more, so 7.5 million in all. Later the same day the owner said yes to 1 million more, to finish Phase 6: 8.5 million in all. That evening they said yes to 500,000 more, "finish Science first, later computing", and at 22:44 yes to another 500,000 to finish Computing: **9.5 million in all is the limit now.** Ask before going over.
- **The limit was broken** on 2026-12-29 at 23:33: about 9.82 million were used, some 320,000 too many, and the 200,000 kept for the owner's own games are gone too. The lead wanted one test game and started all 24 Science wishes (542,583 tokens), because the shorter list had never been saved and nobody looked. The owner was told at once. At 23:51 they said "you must finish science, go ahead", to 450,000 more: **about 10.27 million in all is the limit now**, and 200,000 of it is for the owner's own games. The trial now says first what it will do, takes every wish only with `--all`, and stops at 100,000 tokens, also in the middle of a game, unless `--at-most` says otherwise.
- **The Science document** may be downloaded from pea.ae, only to make our own list. It stays out of the repo. Computing is read on its web page, without a download.

## D-30 Checking answers that code can't work out

**The problem:** code can work out 7 × 8, but not whether "A whale is a mammal" is true, or whether a second answer is right too.
**Decided, for every subject except Maths:**

- **Two models answer without seeing ours,** `ilmu-glm-5.3` and `ilmu-glm-5.3-flash`. Both have to find our answer and no other, or the question goes.
- **An uncertain question never comes back into the same game,** also not with another answer. If somebody was unsure about half of a round, the whole round goes and the writer hears that the idea isn't clear. Before, "a candle makes no shadow" was dropped, asked again and then let through.
- **The writer hears why** each question couldn't be used, one of each kind first, also when we couldn't read it.
- **If a model is silent,** it's asked once more, in groups of three questions and for 12 seconds. Only the group with the hard question is lost.
- **Maths keeps code and one model.** Since QA's round five, code also works out what a name says about a number: "Divisible by 5" next to 700. That pair had been on a table with "Divisible by 10", so a child was told off for a right answer. None of the 59 matching games made before had this fault. Since round six the writer also hears what's learnt two years later, not only one: a Year 2 game went on to change hours into minutes, which is for Year 4.
- **A goal that Cambridge repeats in later years** under another code stays a goal of its own in each year.
- **Each subject offers only the kinds of game that suit it,** one line each in `backend/app/making/kinds.py`. It's only about new games: older ones stay as they are. "Find the slip" is left out for three subjects:
  - **Science and Humanities:** nearly every "wrong" fact has an exception.
  - **Computing:** "Start at 0. Add 8. IF it is 0 THEN you win" was marked as the slip, and both models agreed. But the step isn't wrong, it only never happens, and a child would learn a mistake. Asked again without slips, the same goal made ten good questions like "Start with 5. IF it is more than 10, add 5. ELSE add 10. What is the number?"
- **Matching asks about seven pairs at a time** outside Maths, and never fewer than five. Before, a careful model had every right side of the game to choose from for each question, and thought until it was too late: five of six matching games failed. Now four of the six we tried were made, in 15 to 57 seconds. The other two were refused rightly: "a glass window" goes with "glass" and with "see-through", and a goal about three devices has too few answers for a table.
- **We pick the kind best.** Three Year 5 goals in Computing failed with a kind that we had forced on them. When the writer could pick, all three were made at once. So a new game starts without a kind, and a parent who picks one that doesn't fit is told to pick another or leave it to us.

**The numbers,** with the code of 2026-12-29:

| | English | Science | Computing |
|---|---|---|---|
| Games made, of those asked for | 24 of 26 | 20 of 22, some at the second try | 21 of 28, some at the second try |
| Made for Years 1, 2, 3, 4, 5, 6 | 4 or more each | 3, 3, 4, 4, 3, 3 | 3, 4, 3, 4, 3, 4 |
| Half ready within | 22 s | 32 s | 35 s |
| Tokens for a game | about 22,500 | about 24,000 | about 24,000 |
| Known wrong questions found | 17 of 17, twice | 22 of 22 (17 of them twice), then 19 of 19 with today's instructions | 13 of 13 in five sets, then 15 of 15 four times with today's instructions |

- **English is on.** The lead read every question of the 24 games and found no wrong answer. Then QA read 484 questions of 25 games more strictly. None marks a wrong answer as right, but one had a second right answer ("You are ___." goes with "right", and "too" was on the same table), one whole game gave its answers away (only the wrong line was never a full sentence), and two reasons gave a rule that isn't one. Code now finds games like the second. It also checks what a reason says about letters: in a game made in the app itself, both models had let "'occasion' has two 'c's and two 's's" through, because they can't count letters. For the other two only the prompts were made clearer, so expect one now and then. The two that weren't made: matching where many pairs have the same answer, and putting long sentences in order.
- **Science is on since 2026-12-30, with a note for parents.** `qa` answered 93 questions of the last eight games without ours: all 93 were the same, but about seven had a fault, against three in 484 for English. Four reasons weren't true ("Baby birds cannot find food"), three questions had a second right answer, and three of the seven Medium and Advanced games were too easy. We don't expect more trials to change that: of six such reasons, our two checking models together found three. So `qa` said no by English's measure, and the lead put it to the owner with a way out: switch it on and tell parents. The owner: "put science on, no problem". A Science game that AI made now says so above **Play it** (`read_first` in the API): "AI made this game. Play it first and read the reasons too. Now and then one is wrong, or a second answer fits. Change or delete it before you share." Ready-made games don't, because `qa` solved every question. Blowing up a balloon joined what code stops: a small child can choke on it.
- **What came before that.** On the night of 2026-12-29 `qa` read 21 more AI games, 247 questions, without our answers. 246 picks were the same, but about 4% taught something that isn't quite true, such as "food starts to break down in the stomach", and five of the harder games weren't harder. What code and clearer words can do about it is done since: pieces of the same life cycle, questions that only ask for a name, goal nets, boiling water, and half-truths named in the instructions. Then eight new games were made, all at the first try. The answers were right, but three reasons still weren't quite true. An extra question to the checking model, "is each sentence always so?", changed nothing: with and without it, it found the same 11 of 12 half-truths it had never been told about. But the same sentence that got through once was found the next time, and the second model saw one that the first never did. So where a game is about facts, **both models now read the reasons, and one who sees a fault is enough** (about 4,000 tokens more for a game). An Advanced quiz has at most four questions of one short look, and nothing has a brand name (`brands.py`). Before that, `qa` answered 367 questions of 21 AI games without seeing ours, and 366 were the same. The other one was in a game of slips from before we left that kind out. But three things were wrong that no count shows, so they changed first:
  - **Best isn't true.** "Most rain flows into rivers" was only the best of three choices, and both models let it through. Now a right answer has to be true by itself, and the writer leaves out "most", "main" and "usually". We planted seven such mistakes. Before, the one about rain was never found, and two dangerous ones only every other time. Now all are found, except a toy car with two right answers, which got through once in four tries.
  - **Nothing a child could try and get hurt.** A Year 1 game put "a bright yellow sun" with "You use your eyes", although our instructions already said not to. So code looks too (`backend/app/making/safe_to_try.py`): looking at the Sun, touching fire, tasting powder, things in a socket. In 9,717 stored questions it found one more, "Which sense tells you that a fire is hot?", and called no good one dangerous. A list of words isn't enough, though: `qa` wrote 12 new examples, such as a battery on the tongue, and it let all 12 through. So in Science the checking model now gets a question of its own, "could a child get hurt?", and an answer without it doesn't count. It stopped all 12, twice, and none of 10 harmless ones that look alike.
  - **Levels.** Year 3 Easy, Medium and Advanced for one goal were the same game with other animals. In a subject about facts, a rarer example isn't harder. Now Medium asks what something does or needs, and Advanced needs two facts together. Words alone didn't do it, so code looks at the whole quiz (`backend/app/making/levels.py`), also in Computing: the same reason at most twice and the same right answer at most three times, the right answer clearly the longest at most six times, an IF not always true, and above Easy no question that says its own answer. Two reasons count as the same when three quarters of their words are. Easy may repeat itself up to four times, and if there still isn't enough after a second try, it takes what's alike: of "the Sun is in the middle" there's only one thing to say, and a real game about it was refused. Above Easy we pick a quiz or an order ourselves: nests have only two or three reasons between them, and a pair of facts is mostly a word and what it means. A parent who asks for sorting or matching still gets it. And nothing with a word that only a later year learns, such as IF in Year 2 (`not_yet.py`).
- **Computing is off, and nobody works on it.** On 2026-12-29 at 23:45 the owner said: "forget about computing now, I dont need it". Humanities was dropped the same night: "drop the humanities subject as well". No list, no games, nothing to see in the app. What's built of Computing stays in the repo, hidden: its list, its rules and 20 games for the bank. Where it stood: The secret codes that couldn't be played now carry the code in every question. Years 5 and 6 work when we pick the kind. The lead worked through the last six games and found no wrong answer, except the game of slips that made us leave that kind out. One sorting game about sizes was weak: "1000 bytes" went into the nest "About 1,000 bytes".
- **If the owner wants Computing one day:** `qa` read 21 of its games and said not yet. The rules it asked for are in the code since, but no real game was made with them. So about ten new games, mostly Medium and Advanced, read by `qa` without our answers (about 200,000 tokens: ask first). Then it's one word in its list to switch it on ([curriculum.md](curriculum.md#loading-it-and-going-back)).

**Watch out:** all games were read by the lead, an AI. No teacher has read any yet.

## D-31 One door, and nothing about the children before a PIN

**The owner said:** "Signup and Signin and Children sign in, all are confusing, make it easy. After log out, why it is showing my children name or nest, disgustingly insecure." And later: "there are unnecessary gaps in the middle".
**Decided:** this replaces D-24, and the nests on the sign-in page of D-22.

- **One sheet with two parts,** Parents and Children, on every page before somebody is in. A parent signs in, or creates an account. A child types a PIN and nothing else.
- **The PIN says who it is.** The server compares it with both children's PINs, and always checks two, also for one child, so the time doesn't say how many there are. Only if both have the same PIN does it send their names, after it was typed, and the child taps theirs.
- **No name, avatar or number of children leaves the server before that.** The address that listed them is gone.
- **Wrong PINs count for the family,** not for one child. Otherwise the pause itself would say which child it was, and there would be twice as many tries. After ten minutes they no longer count.
- **The device still remembers the family,** or a child couldn't come in without the parent. Whoever holds it can try PINs, five at a time. **Forget this device** ends that.
- **Nothing a parent was writing outlives signing out.** The words for a new game can hold a child's name and what they find hard. The tab keeps them so a reload loses nothing, and they go from every tab at once, also from one that's opened again later (`api/notes.ts`). Handing the device to a child keeps them. They also go when the server says that no family belongs to this browser, and when somebody leaves while their password is being checked. A reply that comes later puts nothing back. Sign out never waits for something else that's being sent. What stays: results that still have to be sent, under random numbers, and such numbers in the browser's own history. They open nothing.

**Watch out:** a parent who gives both children the same PIN makes them choose a name each time. That's fine, and we don't warn about it: a warning would tell one child the other's PIN.

## D-32 Twelve questions, and any of them can go

**Asked:** the owner found 20 questions too many, and wanted to delete one.
**Decided:**

- **A new game has 10 to 12 questions,** of every kind and for every year: about 5 minutes. Until now it had up to 24, and older children got more. We ask the writer for 17, because some never pass the check.
- **An older game stays as it is.** A round asks 12 of its questions, other ones each time, with every goal and every nest in it. Matching keeps at least four pairs on a table. The server picks them from the round's own ID, so the same round always asks the same ones and nothing new is stored. A parent who plays it first gets such a round too: `GET /api/games/{id}/round`.
- **A parent can delete any question,** without AI: `DELETE /api/games/{id}/items/{item}`. The game keeps at least 6, every nest keeps an egg, and a table keeps four pairs. If it can't go, the parent reads why, and can change it instead.
- **A child never loses stars by it.** Answers to a question that's gone are left out, and the stars are the better of both counts.
- **A goal goes with its last question,** so the game doesn't say that it practises something it never asks. What children practised with it still counts, as when a whole game is deleted (D-28).

**Watch out:** if a parent deletes or changes a question while a child plays it, our voice can't read that question any more, and the device's own voice does. In a game of three tables with four pairs each, no pair can be deleted, only changed. Pairs can't move to another table, because only pairs of one table were checked against each other.

## D-33 A new idea for a game each time

**The problem:** "Suggest a prompt" put one goal into the same few sentences. The owner asked for a new, detailed idea each time.
**Decided:**

- **AI writes it, code picks what's new in it.** Asked the same thing twice, a model tells the same story twice. So code first draws a spark: one of 54 places, one of 14 turns in the story and a helper's name (`backend/app/making/ideas/sparks.py`). It also picks the shape of the sentences (`voices.py`): in the first try with real AI every story was new, and still all 20 said "Build in Pip's usual slips … Start with …, and end with …". A family gets 12 other places before one comes back. AI hears the year, subject, level, goals, kinds of game, what children usually get wrong with these goals, the spark and the shapes, and never anything about a child (SAFE-4).
- **It answers in four parts:** story, what to practise, usual mistakes, how it gets harder. So none can be missing.
- **Code reads it before the parent does** (`good.py`): length, every goal's own words, numbers for that year, no question or answer, nothing our games can't do, no brands, and no name of their own child. If it isn't good, AI hears why and tries again, up to three times.
- **Then code writes one,** with the same spark and real mistakes for that goal. That's also what happens if AI is silent, after 15 seconds, and after 30 ideas in 24 hours. The parent sees no difference and no error.
- **The money is in the same book as the games:** a row in `builds` whose prompt version begins with `idea-`. It needs no new table, and it counts for none of the ten games or thirty tries. It holds no text of the idea.
- **No words are lost.** What a parent wrote comes back with **Put my own words back**, also if they wrote twice. When a game is ready the next page starts empty, but words that no game was made from can still come back there. They stay in that tab, and go with signing out. After a change of level an idea stays, and the page says which level it was for.
- **A parent's words may have 600 letters** instead of 300, so a whole idea fits.

**Tried with real AI on 2026-12-29:** 20 ideas, 10 for Maths and 10 for English, all written by AI, about 1,020 tokens each and none later than 3 seconds. The lead read them all: all could become a game, and none sounded like the one before. `qa` read them too and found the helper called "he" in 5 of 20. Now code refuses that, and 12 more ideas had none. Of five games made from ideas, four were good, with 12 questions each. The fifth asked for "words that make a text stronger", where careful readers don't agree, so it was refused. To see it again: `python -m app.making.trial ideas --subject maths --count 20`.

## D-34 The Games bank: files here, copies for families

**The owner asked for** ready-made games for Years 1 to 6, kept in the database.
**Decided:**

- **The files are the master copy,** one for each game in `backend/app/bank/games/`, as with the syllabus (D-14). `python -m app.bank.load` puts them in the database each time a server starts, after the syllabus. So every server has the same games, a change can be read in git, and loading again changes nothing.
- **The name of the file is the game's name for ever,** such as `maths-y3-medium-times-tables`. A corrected file corrects the game in the bank and keeps its ID. A file with a new name is a new game.
- **One bad file stops the server from starting,** and the message says which file and where. A file needs 10 to 12 questions, a goal of its own year and subject for each question, a title that no other game of that year and subject has (a retired one doesn't count), and two different names under `read_by` (BANK-7).
- **A family gets a copy, never the game itself.** So a parent can change it, and nothing they do reaches the bank or another family. The other way round too: a correction doesn't reach copies, because the parent may have changed theirs and a child may be in the middle of a round.
- **One copy for each family.** Asking twice gives the same one, for the new children as well. If two tabs put it in two nests, nobody is asked about the years; the page says it's in both nests, with the way back. Whoever had it keeps it. After deleting it they can take it again.
- **It isn't one of the ten games** (COST-1). That limit is there for what AI costs, and this costs nothing.
- **To take a game out,** put `"retired": true` in its file, or delete the file, and restart the server. Nobody finds it any more, and families keep their copies. Its row stays in the database, so it can come back as the same game.
- **Our voice reads a game in the bank too,** to a parent who tries it before taking it. A child hears only the family's own copy. The sounds are kept, so ILMU makes each one once. They stay when a game leaves the bank: they hold no family's words, and it may come back.
- **Which subjects:** only those that are offered. Files for a subject that's off are checked and loaded, and appear when it's switched on.
- **What's good for a child now** is worked out from the same states as "What Aina learns" (D-28), each time somebody looks. Nothing new is stored about a child. We do store which game in the bank a family's copy came from.

**Watch out:** a mistake in a game stays in the copies that families took before it was found. We can see which games those are (`games.bank_game_id`), but nobody tells the parents. And when a goal gets another code or year in the syllabus, its games in the bank have to change with it, or the server doesn't start.

## D-35 Public on GitHub

**The owner asked for** the code to go to their own public repo, https://github.com/khaled-saiful-islam/learnosaur, ready for other developers.
**Decided:**

- **Only `main` is there.** Backup and unfinished branches stay on the owner's computer.
- **MIT licence,** as in the owner's other public repos. The owner can still choose another one.
- **Before the first push** the whole history was searched for keys, private files and real people's data. There were none. Everything pushed from now on can be read by anyone, so look before each push.
- **The fonts' licences are in `licenses/`,** because copies of the fonts are in the repo.
- **[CONTRIBUTING.md](../CONTRIBUTING.md) is for people who come to help.** They don't need the lead, QA and approvals in `AGENTS.md`.

**Watch out:** the checks don't run on GitHub. Pushing still needs the owner's word each time.
