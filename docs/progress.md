# Progress

What a new session needs that the files and git can't show. For the next step, run `python3 scripts/resume.py`.

## Now

The look is approved (D-17, [design.md](design.md)). Phase 1, family accounts, is built, and all 18 of its features passed QA. Two reviewers then read all its code (D-19), and what they found is fixed. The owner approved Phase 2 on 2026-12-28, with every suggestion in it.

Phase 2, play and share, is built, checked and committed. 16 of its 18 features passed QA. Two can only be proven with a real child and a real phone: how long a game takes (GAME-6) and the voice on an iPhone or a cheap tablet (GAME-7). Our AI is ILMU, also for the voice (D-23).

Phase 3, the Maths syllabus, is built, checked and committed: 288 learning objectives, and the page **What Aina learns in Maths**. The owner approved its look.

Phases 4 and 5 are built, checked and in this repo: making games with AI ([plan](plans/phase-4-make-games-with-ai.md), D-26, D-27) for **Maths, English and Science**, and seeing what a child learns ([plan](plans/phase-5-progress.md), D-28).

**The order, from the owner on 2026-12-29:** [feedback 1](plans/feedback-1-easier-and-fuller.md), then the [Games bank](plans/games-bank.md), then the rest of Phase 6, then tell the owner and **stop**. Phase 7 waits for their word.

1. **Feedback 1** is finished and in this repo. The owner has to look at it.
2. **The Games bank** is finished and in this repo: 126 games for Maths, English and Science, all from our trials or written by hand.
3. **Phase 6** ([plan](plans/phase-6-three-more-subjects.md)): **Science is on,** with a note for parents that AI made the game (D-30). Computing is built but off, and Humanities was never started: the owner dropped both.

**So everything the owner asked for is done, and development stops here until they say what's next.**

**Not proven yet,** because it needs real AI (look at the token limit below first):

- samples for Maths and English, each fixed since `qa` found a fault: MAKE-4 (levels that clearly get harder, also in Year 1), MAKE-5 (nothing from a later year), MAKE-7 (30 ordinary wishes, none refused) and GAME-4 (no question with two right answers, in English)

**ILMU tokens:** about 10.27 million in all is the limit (D-29), and 200,000 of it is for the owner's own games. The trial is `python -m app.making.trial` in the `api` container. It prints what each game cost: add it up here.

**Can go when the owner doesn't need it:** the test account `games@demo.test` (48 AI games to look at), and the local branches `backup-phase-4` and `joined-phase-6`.

## Waiting for the owner

- **Test it:** make a Maths, an English and a Science game for each child, and play them. No person has read our AI games yet, only AIs. One is waiting in the demo family's home: Dino's Spelling Slip.
- **Phase 7,** ready to launch: its plan is written, with six questions ([plan](plans/phase-7-ready-to-launch.md)). It isn't approved, so don't start it.
- **The newest Science list (0097)** isn't public. Does the owner know a Cambridge school or teacher who can download it?

## Good to know

- If the mockup changes, update the page behind the owner's private link too (the link is in [design.md](design.md)).
- The owner prefers small steps they can test and plain language. Helper agents: `qa` checks every task. `reviewer` reads the code at set points (D-19). `backend` and `frontend` work in their own copy when two parts can go on side by side (D-16). The owner expects the lead to do this without being asked. Agents use the session's model unless the owner chooses another.
- Known small things, left as they are after the review: a new PIN set during a pause doesn't stop the countdown on the child's tablet until they go back; if two families send the same new child ID at the same moment, one gets a server error; a child can sign the family's device out by creating an account of their own, which opens nothing. A parent who leaves during a slow sign-in has to sign in again, and a child who was inside retypes their PIN. The children's nests stay. With cookies blocked, signing in doesn't say why it can't work.
- Two test steps are worded too strictly, and stay as they are: the owner didn't see the point of changing them. ACC-7 says 5 digits are refused; in fact the PIN box stops at 4. SAFE-1 leaves out the ID, the date added and the wrong-PIN count.
- Known small things about making games: "Make it again" on an older game picks the child by year, because we don't store who a game was made for (that would be new data about a child: ask first). After a new edition, a suggestion may name a goal that already has a game. 'ai' and 'ay' sound the same when they're tapped.
- Known small things on the newest pages: on the two smallest phones an 11-letter name breaks beside its stars. In "What they learn" the keyboard loses its place when the goal it's on leaves "Practise next". An egg that has left the bank stays on a shelf that's open already, and opening it says so.
- A child finishes another round without internet, and the parent takes the game out before the result arrives: those stars are lost. When a parent takes a game out, its stars go from the total anyway.
- **Our AI likes to put the right number in the middle.** In 11 of the 22 Maths games in the bank with numbers to choose from, always tapping the middle or the biggest one won. Those are rewritten by hand, and a test guards them. Games that parents make can still have it. To fix that, the writer has to be told and tried again, which costs tokens.
- The three goals "places in a number, dividing and rounding" on one matching game are refused, with advice. That's right: nobody can keep them apart on one table.
- Not tried yet: the voice on a real iPhone or iPad. They ask for a sound in parts, which the server now answers. Try it with a Year 1 game when one is at hand.
- The code is public at https://github.com/khaled-saiful-islam/learnosaur (D-35). Commits use the owner's personal GitHub identity, set for this folder only. The pictures in the README are in `docs/screenshots/`, taken with the demo family: take them again when those screens change.

## Log

| Date | What happened |
|---|---|
| 2026-12-27 | Owner described the idea and answered the first questions. Requirements, decisions, curriculum notes and working rules written. |
| 2026-12-27 | Owner approved requirements 1.0, including every Proposed item, and chose first-language English. |
| 2026-12-27 | Syllabus research: structure of all 5 subjects recorded. Official documents need a Cambridge login. |
| 2026-12-27 | Owner chose public copies of the syllabus, and added optional learning objectives (requirements 1.1). |
| 2026-12-27 | Owner approved requirements 1.1, curriculum storage and the tech stack. Build plan and Phase 1 steps written. |
| 2026-12-27 | Owner asked that any session can stop and a new one continue. Added `resume.py`, automatic start-up summary and git history (D-15). |
| 2026-12-27 | Owner chose a lead and QA using subagents. QA role written, not used yet. |
| 2026-12-27 | Owner approved the build plan and asked for backend and frontend agent files, to use when needed. Phase 0 started. |
| 2026-12-27 | Owner's design brief: not like other AI apps, a different design architecture, world-class, easy, with a wow factor. |
| 2026-12-27 | Mockup of four screens built in a cut-paper folk-art style and sent to the owner. The full journey was tested at 390, 768, 1024 and 1440 px. |
| 2026-12-27 | Owner found the pink colours hard on the eyes. Replaced with three calm versions to choose from. |
| 2026-12-27 | Owner approved the look with the Meadow colours. Design rules and the list of 66 features written. |
| 2026-12-27 | Owner approved the Phase 1 steps, without emails for now (D-18). Phase 1 started. |
| 2026-12-27 | Owner asked for the "o" in Learnosaur to be an egg. Added to the mockup and design rules. |
| 2026-12-27 | Owner asked who reviews the code, and approved a reviewer role with two reviews in Phase 1 (D-19). |
| 2026-12-27 | Owner put off the first code review until after Task 8, perhaps (D-19). |
| 2026-12-27 | Owner agreed that a new PIN sends out anyone using the old one, and asked for Tasks 7 and 8 together. |
| 2026-12-27 | QA found 5 problems in Task 7. Owner asked why the lead hadn't split the work: `frontend` now finishes Task 8 while the lead fixes them. Owner: the lead must think ahead and know when to run each agent. Rules written down, and the safe part of Task 9 started. |
| 2026-12-27 | Phase 2 steps drafted. Owner: after Task 9, pause and review the server and the screens, fix the problems, then move on (D-19). |
| 2026-12-28 | Tasks 7 and 8 finished. In Task 8, QA got into the parent area as a child with a password saved in the browser, so a saved password no longer counts (D-20). |
| 2026-12-28 | Task 9 finished: installing, the offline page and full journeys. All 18 Phase 1 features passed QA. Pictures of every page sent to the owner. |
| 2026-12-28 | Two reviewers read all the code of Phase 1. The serious thing they found, the parent area opening after a late reply, took four rounds with QA. The parent's key now comes in two halves (D-21), and a page the browser kept starts again. |
| 2026-12-28 | Owner signed out and found no way in for the children, only the email form. Decided: the nests stay after **Sign out** (D-24). Owner also asked for less waiting: while building, only the tests a change touches, and one QA round for the last three pieces together. |
| 2026-12-28 | The reviewer read the finished part of Phase 2 early, while the rest was being built: ready, nothing that must be fixed. |
| 2026-12-28 | Owner approved Phase 3 with every suggestion: only Maths, then AI, then English (D-25). Owner: the lead must manage the whole project at once and never let the engineers stand still while QA works. Written into `AGENTS.md`; `backend` and `frontend` start Phase 3 while QA finishes Phase 2. |
| 2026-12-28 | All 288 Maths objectives recorded in our own words and compared with the document by QA. Four ILMU models tried on six games: about one game in three had a wrong answer before checking, and a second model caught them all. Phase 4 planned from that. |
| 2026-12-28 | Owner approved Phase 4 with all seven suggestions (D-26). `backend` and `frontend` start it while Phases 2 and 3 are being finished. |
| 2026-12-28 | Owner saw pictures of "What Aina learns in Maths" and "Make a game" and approved the look of both. The trial of the AI models is recorded (D-27), and the plan for Phase 5 is written. |
| 2026-12-28 | Phase 3 finished. The reviewer found four serious things in Phase 4, such as code that could turn a right order into a wrong one. Speech-to-text showed that ILMU's voice swallows the end of "eighths", so fractions from sevenths on are said as "three over eight". |
| 2026-12-28 | Owner approved Phase 5, two limits, 1 million more tokens and a try with the real AI. All 40 trial games made once more: 35 made, four of the other five after fixes, and no wrong answer in 61 games. The lead found questions with two right answers by reading them, and code now catches those. |
| 2026-12-28 | Owner approved the look of the progress map and `pytest-xdist` (tests side by side), and said to leave the password pause as it is. All 2,092 server tests now take about a minute, in the joined copy. |
| 2026-12-28 | All 40 trial games once more: 38 made, no wrong answer found in 739 questions. Phases 4 and 5 saved into this repo. The owner stopped all building and testing to try it first, so QA's fourth round is still to do. |
| 2026-12-28 | Owner restarted the work: finish everything up to and including Phase 6. QA's round four, the check for English games and the search for the 1-pixel fault started together. |
| 2026-12-29 | Owner allowed 7.5 million tokens in all (D-29) and the download of the Science document. English is on, Science and Computing are built but off (D-30). QA's fifth round found a true match that was called wrong, and its sixth read 1,223 questions one by one: eight smaller things, all fixed the same day. Everything is now in this repo, and the plan for Phase 7 is written. |
| 2026-12-29 | The lead made one English wish three times with the real AI, twice in the owner's app. Once it was refused, though nothing was wrong with it. Once the whole game was lost to a crash. Once it was made, with a false reason ("two 's's" in "occasion") and one line in bigger letters. The crash, the reason and the letters are fixed, each with a test. QA then found that the new check of letters called true explanations untrue, and that one invisible character could still lose a game. Both are fixed. |
| 2026-12-29 | Owner tried the app and sent eleven points: the way in was confusing and showed children's names after signing out, games are too long, pages have gaps, and more ([the plan](plans/feedback-1-easier-and-fuller.md)). They also asked for a Games bank, after the feedback ([its plan](plans/games-bank.md)). The lead built the new way in (D-31), the golden egg, an egg for each subject and the movement between pages, while four engineers build the rest. The trials for Science and Computing wait, because games get fewer questions. |
| 2026-12-29 | The first part of the owner's feedback is in: one door for parents and children, no child's name before a PIN or a password, nothing left after signing out (D-31), pages that move, a golden egg that glows when pointed at, and an egg for each subject. The rest of [the plan](plans/feedback-1-easier-and-fuller.md) is built in a copy and with `qa`. |
| 2026-12-29 | The rest of the owner's feedback and the Games bank are in this repo. New since the morning: 12 questions in a game, any question can be deleted, ideas that AI writes anew each time, "What they learn" with one topic open and what to practise next, shelves with pages, eggs that can be dragged into a nest, and a valley for each child. QA read or solved every ready-made game and tested each part in the owner's Chrome. |
| 2026-12-30 | Science is on (D-30). `qa` said not yet twice, because about 7 in 100 questions still have a small fault, and more trials wouldn't change that. The owner chose to switch it on, with a note above **Play it** that AI made the game. The bank shows 20 Science games too. Computing and Humanities are dropped. |
| 2026-12-30 | The owner made a public repo on GitHub and asked for the code to go there, ready for other developers (D-35). Added a new README with pictures, `CONTRIBUTING.md` and the licences. A clean clone started, and its checks passed. |
| 2026-12-30 | The owner asked how other developers can find the repo, and said yes to better search words and starter issues. GitHub search reads only the name, description and topics, so those now have the words people look for. Five issues are open on GitHub, all from the known small things in this file and one browser test that failed once. |
