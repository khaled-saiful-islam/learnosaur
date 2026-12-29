# Learnosaur

A web app and installable PWA where parents make practice games with AI and share them with their children. Version 1 follows the Cambridge Primary curriculum, Years 1–6.

**Status:** parents can make Maths and English games with AI, share them, and see what each child learns (Phases 0 to 5). Science and Computing are built but switched off until their trials are finished (Phase 6). See [docs/progress.md](docs/progress.md) for the latest.

## How it will work

1. A parent signs up and adds up to 2 children, each with a year and a PIN.
2. The parent picks a subject and level, then picks a topic, writes a prompt or edits a suggested one.
3. AI builds the game, and the parent plays it first.
4. The parent shares it with one child or both.
5. The child enters their PIN and plays as often as they like.

## Find your way around

| File | What it's for |
|---|---|
| [docs/requirements.md](docs/requirements.md) | What we're building, and what we're not |
| [docs/decisions.md](docs/decisions.md) | What was decided and why |
| [docs/design.md](docs/design.md) | The approved look: colours, type, drawing rules and wording |
| [docs/curriculum.md](docs/curriculum.md) | What we know about the Cambridge syllabus |
| [docs/how-we-work.md](docs/how-we-work.md) | Standards for code, tests, AI and safety, and why the repo is set up this way |
| [docs/build-plan.md](docs/build-plan.md) | The 8 phases, and what you can test after each |
| [docs/plans/phase-0-look-and-feel.md](docs/plans/phase-0-look-and-feel.md) | Phase 0: the mockup, finished |
| [docs/plans/phase-1-family-accounts.md](docs/plans/phase-1-family-accounts.md) | Detailed steps for Phase 1 |
| [docs/plans/phase-2-play-and-share.md](docs/plans/phase-2-play-and-share.md) | Phase 2 in steps: five games, sharing and stars |
| [docs/plans/phase-3-maths-syllabus.md](docs/plans/phase-3-maths-syllabus.md) | Phase 3 in steps: the Maths syllabus |
| [docs/plans/phase-4-make-games-with-ai.md](docs/plans/phase-4-make-games-with-ai.md) | Phase 4 in steps: make games with AI |
| [docs/plans/phase-5-progress.md](docs/plans/phase-5-progress.md) | Phase 5 in steps: how each child is doing |
| [docs/plans/feedback-1-easier-and-fuller.md](docs/plans/feedback-1-easier-and-fuller.md) | The owner's feedback of 2026-12-29: what we make of each point, and who does it |
| [docs/plans/games-bank.md](docs/plans/games-bank.md) | The Games bank: ready-made games for every year. After the feedback |
| [docs/plans/phase-6-three-more-subjects.md](docs/plans/phase-6-three-more-subjects.md) | Phase 6 in steps: Science, Computing and Humanities |
| [docs/plans/phase-7-ready-to-launch.md](docs/plans/phase-7-ready-to-launch.md) | The detailed steps for Phase 7: emails, safety and going online. A draft for the owner to approve |
| [docs/features.json](docs/features.json) | Test steps for every requirement, and which ones pass |
| [docs/progress.md](docs/progress.md) | Where we are and what's waiting for the owner |
| [scripts/resume.py](scripts/resume.py) | Shows the next step and any unfinished work |
| `backend/`, `frontend/`, `e2e/` | The server, the screens, and the browser tests |
| `design/mockup/` | The approved mockup. Open `index.html` to see it. |
| [AGENTS.md](AGENTS.md) | Working rules for AI agents. `CLAUDE.md` loads the same file. |
| [scripts/check_docs.py](scripts/check_docs.py) | Checks links, IDs, plan coverage, the feature list and the length of `AGENTS.md` |

**New here?** Read the requirements, then the decisions, then progress.

## Pick up where we left off

Open your AI tool **inside this folder**. Claude Code shows the current state by itself. With any other tool, or by hand, run:

```bash
python3 scripts/resume.py
```

## Run it

You need [Docker](https://docs.docker.com/get-docker/), `make`, and Python 3.9 or later.

```bash
make up       # then open http://localhost:1001
make demo     # a family to test with. It prints the email, password and PINs
make check    # docs, lint, types and tests
make e2e      # full journeys in a real browser
make down     # stop. Your data is kept
```

The first start takes a few minutes, because it downloads the tools. If a port is taken, change it in `.env`.
