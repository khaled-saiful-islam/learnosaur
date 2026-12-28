# Progress

What a new session needs that the files and git can't show. For the next step, run `python3 scripts/resume.py`.

## Now

The look is approved (D-17, [design.md](design.md)). Phase 1, family accounts, is built, and all 18 of its features passed QA. Two reviewers then read all its code (D-19), and what they found is fixed. The owner approved Phase 2 on 2026-12-28, with every suggestion in it.

Phase 2, play and share, is built, checked and committed. 16 of its 18 features passed QA. Two can only be proven with a real child and a real phone: how long a game takes (GAME-6) and the voice on an iPhone or a cheap tablet (GAME-7). Our AI is ILMU, also for the voice (D-23).

**Next:** several things at once.

- **Phase 3** ([its plan](plans/phase-3-maths-syllabus.md)): the server and the page passed QA and the review, except for small points that `frontend` is fixing. Then it's merged here and committed.
- **Phase 4** ([its plan](plans/phase-4-make-games-with-ai.md)), approved on 2026-12-28 (D-26). `backend` builds Task 2 (builds, limits and links) in the copy `learnosaur-be-making` (port 1201). `frontend` builds Task 5 (the page) in `learnosaur-fe-making` (port 1211). The lead does Task 1 (the trial) and Task 3 (write and check) in `learnosaur-lead-making` (port 1221).

All copies are in the session's scratchpad. `learnosaur-be-making` holds Phases 2 and 3 joined. If the copies are gone, everything that isn't committed here has to be built again.

## Waiting for the owner

- **The look of "What Aina learns in Maths":** pictures sent on 2026-12-28.
- **Wrong passwords on a child's tablet:** asked on 2026-12-28. The owner answered how children should log in (D-22), but not this, so ask again in simpler words. Ten of them now stop the parent signing in anywhere for 15 minutes, so a child can lock their parent out. Suggested: on a linked device, only that device pauses. It changes an approved rule and perhaps the database, so ask first. The code is `check_family_password` in `backend/app/access/service.py`, and `test_child_entry.py` expects the shared limit.
- They've been told that a saved password doesn't count (D-20) and may want it changed.

## Good to know

- `pytest-xdist` would halve the server tests to about 18 s, but it's a new dependency and the owner hasn't been asked.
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
