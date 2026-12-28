# Progress

What a new session needs that the files and git can't show. For the next step, run `python3 scripts/resume.py`.

## Now

The look is approved (D-17, [design.md](design.md)). Phase 1, family accounts, is built, and all 18 of its features passed QA. Two reviewers then read all its code (D-19), and what they found is fixed. The owner approved Phase 2 on 2026-12-28, with every suggestion in it.

The owner asked for the whole phase to be finished before the next report. Our AI is ILMU, also for the voice (D-23).

**Next:** Phase 2, in the order of [its plan](plans/phase-2-play-and-share.md).

**Being built now:** Tasks 6 and 7 are committed, with the frame and the sorting game (Task 3) they need. Task 3 isn't finished: QA found 8 problems in it, and the lead is fixing them. Task 5 (Spot and Quick) is in this folder and works, but QA hasn't seen it. Task 4 (Match and Put in order) is being built in a copy in the session's scratchpad, `learnosaur-fe-task4`.

## Waiting for the owner

- **Wrong passwords on a child's tablet:** asked on 2026-12-28. The owner answered how children should log in (D-22), but not this, so ask again in simpler words. Ten of them now stop the parent signing in anywhere for 15 minutes, so a child can lock their parent out. Suggested: on a linked device, only that device pauses. It changes an approved rule and perhaps the database, so ask first. The code is `check_family_password` in `backend/app/access/service.py`, and `test_child_entry.py` expects the shared limit.
- **After Sign out, can children still enter on that device?** Now they can't: no names are left on it (ACC-9). A parent who only wants to hand over the device taps **Children's area** instead.
- They've been told that a saved password doesn't count (D-20) and may want it changed.

## Good to know

- `pytest-xdist` would halve the server tests to about 18 s, but it's a new dependency and the owner hasn't been asked.
- If the mockup changes, update the page behind the owner's private link too (the link is in [design.md](design.md)).
- Humanities has no readable syllabus copy yet, and the latest Science edition isn't confirmed. Neither matters before Phase 6. See [curriculum.md](curriculum.md).
- The owner prefers small steps they can test and plain language. Helper agents: `qa` checks every task. `reviewer` reads the code at set points (D-19). `backend` and `frontend` work in their own copy when two parts can go on side by side (D-16). The owner expects the lead to do this without being asked. Agents use the session's model unless the owner chooses another.
- Known small things, left as they are after the review: a new PIN set during a pause doesn't stop the countdown on the child's tablet until they go back; if two families send the same new child ID at the same moment, one gets a server error; a child can sign the family's device out by creating an account of their own, which opens nothing. A parent who leaves during a slow sign-in has to sign in again, and a child who was inside retypes their PIN. With cookies blocked, signing in doesn't say why it can't work.
- Two test steps are worded too strictly, and stay as they are: the owner didn't see the point of changing them. ACC-7 says 5 digits are refused; in fact the PIN box stops at 4. SAFE-1 leaves out the ID, the date added and the wrong-PIN count.
- **For Phase 4, from QA:** the voice reads "20-6" without spaces as "twenty-six", so a made game must use the real minus sign (−) with spaces. And no test can tell whether a reason written in words is true ("After 4 comes 6"), so the answer checker has to read the reasons too.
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
