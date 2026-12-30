<div align="center">

<img src="frontend/public/icons/icon.svg" alt="" width="96">

# Learnosaur

**Parents make practice games with AI, play them first, then share them with their children.**

For Maths, English and Science, following the Cambridge Primary curriculum, Years 1–6.

[![License: MIT](https://img.shields.io/badge/license-MIT-2f5a4f.svg)](LICENSE)
![Python 3.13](https://img.shields.io/badge/Python-3.13-3776ab.svg)
![React 19](https://img.shields.io/badge/React-19-149eca.svg)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-336791.svg)
![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8.svg)

<img src="docs/screenshots/home-desktop.jpg" alt="A parent's home: two children's nests with dinosaurs, a golden egg to make a game, and a shelf of games waiting to be shared" width="800">

</div>

**Status:** version 1 is built and runs on your own computer. It isn't online yet: emails, a legal check and going live are the next phase. See [docs/progress.md](docs/progress.md) for the latest.

## How it works

1. A parent signs up and adds up to 2 children, each with a school year and a PIN.
2. The parent picks a subject and a level, then picks a learning goal, writes a wish or asks for an idea.
3. AI writes the questions, and the app checks every answer. The parent plays the game first.
4. The parent shares it by dragging its egg into a child's nest.
5. The child types their PIN and plays as often as they like. The parent sees what they've learnt.

## A quick tour

| | |
|---|---|
| <img src="docs/screenshots/play-desktop.jpg" alt="The sorting game: a long-neck dinosaur carries an egg to one of three nests"> | <img src="docs/screenshots/make-desktop.jpg" alt="Making a game by finishing a sentence: a Maths game for Aina at Medium level"> |
| **Play.** Five kinds of game: sort, match, put in order, find the slip, and quick-fire. A wrong move gets a kind reason, never a telling-off. | **Make a game** by finishing a sentence. Pick a goal, write your own wish, or let AI suggest an idea. |
| <img src="docs/screenshots/syllabus-desktop.jpg" alt="What Aina learns in Maths: every goal for the year, what's hardest so far and what's new to try"> | <img src="docs/screenshots/bank-desktop.jpg" alt="The Games bank: ready-made games for Years 1 to 6"> |
| **What they learn.** Every goal for the year in plain words, with what's going well, what's hard and what to try next. | **Games bank.** 126 ready-made games for every year. They need no AI and cost nothing. |

<p align="center">
  <img src="docs/screenshots/child-phone.jpg" alt="A child's own valley on a phone, with the next game to play" width="260">
  <img src="docs/screenshots/play-phone.jpg" alt="The sorting game on a phone" width="260">
</p>

## Run it

You need [Docker](https://docs.docker.com/get-docker/), `make`, and Python 3.9 or later. No AI key is needed to look around.

```bash
git clone https://github.com/khaled-saiful-islam/learnosaur.git
cd learnosaur
make up       # then open http://localhost:1001
make demo     # a family to test with. It prints the email, password and PINs
```

The first start takes a few minutes, because it downloads the tools. If a port is taken, change it in `.env`.

| Command | What it does |
|---|---|
| `make check` | Docs, lint, types and tests |
| `make e2e` | Full journeys in real browsers |
| `make logs` | Shows what the app is doing |
| `make down` | Stops the app. Your data is kept |
| `make help` | Shows all the commands |

**To make games with AI,** put an [ILMU](https://ilmu.ai) key in `.env` as `ILMU_API_KEY` and run `make up` again. Without a key everything else works, and the device's own voice reads aloud. [More about keys and other AI providers](CONTRIBUTING.md#do-you-need-an-ai-key).

## Under the hood

| Part | Choice |
|---|---|
| Screens | React 19, TypeScript, Vite, Tailwind CSS 4, Motion. Installable, with an offline page |
| Server | Python 3.13, FastAPI, SQLAlchemy 2, Alembic, Pydantic |
| Data | PostgreSQL 17 |
| AI | ILMU, for writing games, checking them and reading aloud |
| Tests | pytest, Vitest and Playwright in Chrome, Safari's engine and Firefox |

```mermaid
flowchart LR
  P[Parent's wish] --> R[Match it to a<br/>learning goal]
  R --> W[AI writes<br/>the questions]
  W --> C{Code and other models<br/>answer them too}
  C -->|they don't agree| W
  C -->|they agree| G[Parent plays it first]
  G -->|shares it| K[Child plays]
  K --> S[What they've learnt]
```

A few things worth a look:

- **AI never writes game code.** It fills games that we built and tested, so a game always works.
- **The model that writes a question doesn't approve it.** In Maths, code works out the answer where it can. In English and Science, two other models answer without seeing ours, and both have to agree. It's still not perfect, so the parent always plays first ([why](docs/decisions.md)).
- **AI never hears about the child.** It gets the year, subject, level and topic, never a name or a result.
- **Nothing shows before a PIN.** A device without a signed-in family says nothing about who lives there.
- **The curriculum is data, not code,** so other curricula can be added later.

## Find your way around

**New here?** Start with [CONTRIBUTING.md](CONTRIBUTING.md): how to set up, where things are, and how to send a change.

| File | What it's for |
|---|---|
| [CONTRIBUTING.md](CONTRIBUTING.md) | From a fresh clone to a pull request |
| [docs/requirements.md](docs/requirements.md) | What we're building, and what we're not |
| [docs/decisions.md](docs/decisions.md) | What was decided and why |
| [docs/design.md](docs/design.md) | The approved look: colours, type, drawing rules and wording |
| [docs/curriculum.md](docs/curriculum.md) | What we know about the Cambridge syllabus |
| [docs/how-we-work.md](docs/how-we-work.md) | Standards for code, tests, AI and safety, and why the repo is set up this way |
| [docs/build-plan.md](docs/build-plan.md) | The 8 phases, and what you can test after each |
| [docs/features.json](docs/features.json) | Test steps for every requirement, and which ones pass |
| [docs/progress.md](docs/progress.md) | Where we are and what's next |
| [AGENTS.md](AGENTS.md) | Working rules for AI agents. `CLAUDE.md` loads the same file |
| [scripts/resume.py](scripts/resume.py) | Shows the next step and any unfinished work |
| [scripts/check_docs.py](scripts/check_docs.py) | Checks links, IDs, plan coverage, the feature list and the length of `AGENTS.md` |
| `backend/`, `frontend/`, `e2e/` | The server, the screens, and the browser tests |
| `design/mockup/` | The approved mockup. Open `index.html` to see it |

<details>
<summary><b>The plans, phase by phase</b></summary>

| Plan | What's in it |
|---|---|
| [Phase 0](docs/plans/phase-0-look-and-feel.md) | The look and feel |
| [Phase 1](docs/plans/phase-1-family-accounts.md) | Family accounts |
| [Phase 2](docs/plans/phase-2-play-and-share.md) | Five games, sharing and stars |
| [Phase 3](docs/plans/phase-3-maths-syllabus.md) | The Maths syllabus |
| [Phase 4](docs/plans/phase-4-make-games-with-ai.md) | Making games with AI |
| [Phase 5](docs/plans/phase-5-progress.md) | How each child is doing |
| [Phase 6](docs/plans/phase-6-three-more-subjects.md) | Science. Computing and Humanities were dropped |
| [Phase 7](docs/plans/phase-7-ready-to-launch.md) | Emails, safety and going online. A draft, not started |
| [Feedback 1](docs/plans/feedback-1-easier-and-fuller.md) | An easier way in and fuller pages |
| [Games bank](docs/plans/games-bank.md) | Ready-made games for every year |

</details>

## Licence

The code is under the [MIT licence](LICENSE). The fonts in `frontend/public/offline/` are Andika and Bagel Fat One, under the SIL Open Font License ([Andika](licenses/andika-OFL.txt), [Bagel Fat One](licenses/bagel-fat-one-OFL.txt)).

Learnosaur isn't connected to Cambridge University Press & Assessment. The learning goals are written in our own words, and Cambridge hasn't checked or approved them, or this app.
