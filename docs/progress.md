# Progress

What a new session needs that the files and git can't show. For the next step, run `python3 scripts/resume.py`.

## Now

The look is approved (D-17, [design.md](design.md)). Phase 1, family accounts, is built, and all 18 of its features passed QA. Nothing new is being built.

**The code review of the whole phase is next** (D-19, Task 9 Steps 6 and 7): two `reviewer` agents side by side, one on the server, one on the screens and browser tests. Then fix, have `qa` re-check, commit, and tell the owner. The small things saved for it are under "Good to know".

## Waiting for the owner

- Nothing right now. After Task 9 building stops for a review of all the code, and its problems are fixed before anything new starts (D-19). Then they need to approve the [Phase 2 steps](plans/phase-2-play-and-share.md) and answer the 4 questions at the top of it. Don't build any of it before that.
- They've been told that a saved password doesn't count (D-20) and may want it changed.

## Good to know

- `pytest-xdist` would halve the server tests to about 18 s, but it's a new dependency and the owner hasn't been asked.
- If the mockup changes, update the page behind the owner's private link too (the link is in [design.md](design.md)).
- Humanities has no readable syllabus copy yet, and the latest Science edition isn't confirmed. Neither matters before Phase 6. See [curriculum.md](curriculum.md).
- The owner has already said yes to the review after Task 9. Don't ask again, and don't start Phase 2 before its problems are fixed.
- The owner prefers small steps they can test and plain language. Helper agents: `qa` checks every task. `reviewer` reads the code at set points (D-19). `backend` and `frontend` work in their own copy when two parts can go on side by side (D-16). The owner expects the lead to do this without being asked. Agents use the session's model unless the owner chooses another.
- After a mistake with the password, tapping **Open** on the empty box shows two messages. Look at it in the review.
- From QA's check of the whole phase, for the review: a new PIN set during a pause doesn't stop the countdown on the child's tablet until they go back; trying to sign in after deleting an account stores that email again as a wrong try, until the next password check 30 minutes later.
- Small things for the screens review: on wide screens, **Children's area** jumps left when its error appears.
- To tell the owner: ten wrong passwords on the child's tablet stop the parent signing in anywhere for 15 minutes. It follows the plan, but a child can cause it.
- To tell the owner: two steps in `docs/features.json` are worded too strictly. ACC-7 says 5 digits are refused, but the PIN box simply stops at 4. SAFE-1 lists what we store about a child, but leaves out the ID, the date added and the wrong-PIN count.
- Small things for the review after Task 9: if two families send the same new child ID at the same moment, one gets a server error; and if another device adds the first child while a parent is typing a nickname, coming back to the page moves the focus away. Also from Task 8: after handing over, the parent's old tab still shows names and years until the server answers; a child can sign the family's device out by creating an account of their own, which opens nothing but means the parent has to sign in again; and at 390 px a 30-letter nickname pushes the last row of PIN keys below the screen.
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
