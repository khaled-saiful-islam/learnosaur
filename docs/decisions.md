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

Parents can pick from the syllabus or write a prompt. **Suggest a prompt** helps those who don't know what to write. Levels are Easy, Medium and Advanced.

## D-8 AI fills tested game types

**Alternatives**

- **AI writes each game's code:** more variety, but unreliable. When Mentora tried this, only about one build in three passed, after 4–6 minutes each.
- **AI fills game types we built and tested:** fewer styles, but every game works, builds quickly and can be checked for wrong answers.

**Choice:** the second. Variety grows as we add game types.

## D-9 Tech stack

**Choice:** React with TypeScript for the app, FastAPI (Python) for the server, Postgres for data, all run in Docker. Games are built in React with animation, not a game engine.
**Why:** the owner's Starboard v2 already uses a similar stack, and Python can work out maths answers itself.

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
- **ILMU tokens:** 2.5 million more, so 7.5 million in all. Later the same day the owner said yes to 1 million more, to finish Phase 6: **8.5 million in all is the limit now.** Ask before going over.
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
- **Each subject offers only the kinds of game that suit it,** one line each in `backend/app/making/kinds.py`. Science and Humanities start without "find the slip", because nearly every "wrong" fact has an exception. It's only about new games: older ones stay as they are.

**The numbers,** with the code of 2026-12-29:

| | English | Science | Computing |
|---|---|---|---|
| Games made, of those asked for | 24 of 26 | 9 of 12 | 4 of 8 |
| Half ready within | 22 s | 25 s | 19 s |
| Tokens for a game | about 22,500 | about 28,400 | about 31,900 |
| Known wrong questions found | 17 of 17, twice | 22 of 22 (17 of them twice) | 13 of 13 in five sets; a sixth had no answer in time |

- **English is on.** The lead read every question of the 24 games and found no wrong answer. Then QA read 484 questions of 25 games more strictly. None marks a wrong answer as right, but one had a second right answer ("You are ___." goes with "right", and "too" was on the same table), one whole game gave its answers away (only the wrong line was never a full sentence), and two reasons gave a rule that isn't one. Code now finds games like the second. It also checks what a reason says about letters: in a game made in the app itself, both models had let "'occasion' has two 'c's and two 's's" through, because they can't count letters. For the other two only the prompts were made clearer, so expect one now and then. The two that weren't made: matching where many pairs have the same answer, and putting long sentences in order.
- **Science is off.** The trial isn't finished: the plan asks for 20 games, at least 3 for each year. Two of the first seven games had wrong ones, about shadows and about changes that can be undone. The four made since the rules above have no wrong answer, but in one about changes that can be undone, three of 18 could be argued about ("cutting a string", "mixing flour and sugar", "washing off mud"). "Find the slip" about shadows was refused twice, which is right: a lamp that's off does make a shadow.
- **Computing is off.** Four of eight were made, and one of those can't be played: "What is 1?" for a secret code that the child never sees. The writer and the reader now know that a code stands in the question itself, but that isn't tried yet. In Year 5 the writer's questions were longer than our 80 letters, three rounds long. Sorting and quick-fire work so far; order, slips and matching didn't in one try each.
- **To finish both,** the trials need about 1 million more tokens (D-29). The owner said yes on 2026-12-29. Then it's one word in each list to switch a subject on ([curriculum.md](curriculum.md#loading-it-and-going-back)).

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
