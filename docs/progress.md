# Progress

What a new session needs that the files and git can't show. For the next step, run `python3 scripts/resume.py`.

## Now

The look is approved (D-17, [design.md](design.md)). Phase 1, family accounts, is built, and all 18 of its features passed QA. Two reviewers then read all its code (D-19), and what they found is fixed. The owner approved Phase 2 on 2026-12-28, with every suggestion in it.

Phase 2, play and share, is built, checked and committed. 16 of its 18 features passed QA. Two can only be proven with a real child and a real phone: how long a game takes (GAME-6) and the voice on an iPhone or a cheap tablet (GAME-7). Our AI is ILMU, also for the voice (D-23).

Phase 3, the Maths syllabus, is built, checked and committed: 288 learning objectives, and the page **What Aina learns in Maths**. The owner approved its look.

**Phases 4 and 5 are built and in this repo:** making games with AI ([plan](plans/phase-4-make-games-with-ai.md), D-26, D-27) and seeing what a child learns ([plan](plans/phase-5-progress.md), D-28). The English list is in too, 581 objectives, but English games wait until the owner has tested Maths.

**The owner restarted the work** on 2026-12-28 at 18:14: "go ahead, finish until phase 6 and let me know. you can proceed your remaining tasks as well". So English games no longer wait for the owner's own test, and Phase 6 is approved with its suggestions. Their data was backed up first, in `~/.learnosaur-backups/`.

**Finished on 2026-12-28, not in this repo yet:** QA's round four, the check for subjects that code can't judge, the 1-pixel fault (a longer reason pushed the cards down), and the pages for more than one subject. The last three are joined in the copy `learnosaur-join2`, port 1401, where all server and screen tests pass.

**What QA found:** with three goals picked, all questions were for one of them (serious); some Advanced games had work of a later year; three questions of 1,059 had a second right answer; one child's prompt stood ready for the other child.

**Going on now, side by side.** The copies are in the session's scratchpad, and each one hands in a `.patch` there:

| Who | What | Copy |
|---|---|---|
| `backend` | Every picked goal practised, and nothing of a later year | `learnosaur-be-goals`, 1411 |
| A second `backend` | Phase 6, Task 2, and `GET /api/syllabus` | `learnosaur-be-years`, 1421 |
| `frontend` | A prompt stays with its child; subjects from the new address | `learnosaur-fe-draft`, 1431 |
| Two more | The lists for Computing and Science (Phase 6, Task 1) | `learnosaur-lists-computing`, `learnosaur-lists-science` |
| `reviewer` | Reads the check with two models | `learnosaur-review4` |
| Lead | English prompts and requests, and the trial with the real AI | `learnosaur-join2` |

**ILMU tokens:** 7.5 million in all is the limit (D-29). `spent.py` in the scratchpad counts them; run it before each trial. About 4.8 million were used on the morning of 2026-12-29.

**At the end:** the branch `backup-phase-4`, the copies in the scratchpad and the test account `games@demo.test` (48 AI games, for the owner to look at) can go when the owner doesn't need them.

## Waiting for the owner

- **For Phase 6:** the Humanities list (0065) and the newest Science one (0097) aren't public. Does the owner know a Cambridge school or teacher who can download them?

## Good to know

- If the mockup changes, update the page behind the owner's private link too (the link is in [design.md](design.md)).
- Humanities has no readable syllabus copy yet, and the latest Science edition isn't confirmed. Neither matters before Phase 6. See [curriculum.md](curriculum.md).
- The owner prefers small steps they can test and plain language. Helper agents: `qa` checks every task. `reviewer` reads the code at set points (D-19). `backend` and `frontend` work in their own copy when two parts can go on side by side (D-16). The owner expects the lead to do this without being asked. Agents use the session's model unless the owner chooses another.
- Known small things, left as they are after the review: a new PIN set during a pause doesn't stop the countdown on the child's tablet until they go back; if two families send the same new child ID at the same moment, one gets a server error; a child can sign the family's device out by creating an account of their own, which opens nothing. A parent who leaves during a slow sign-in has to sign in again, and a child who was inside retypes their PIN. The children's nests stay. With cookies blocked, signing in doesn't say why it can't work.
- Two test steps are worded too strictly, and stay as they are: the owner didn't see the point of changing them. ACC-7 says 5 digits are refused; in fact the PIN box stops at 4. SAFE-1 leaves out the ID, the date added and the wrong-PIN count.
- Not tried yet: the voice on a real iPhone or iPad. They ask for a sound in parts, which the server now answers. Try it with a Year 1 game when one is at hand.
- Commits use the owner's personal GitHub identity, set for this folder only.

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
