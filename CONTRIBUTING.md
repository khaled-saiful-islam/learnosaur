# Contributing

Thanks for looking at Learnosaur. This page takes you from a fresh clone to a pull request.

## Set up

You need [Docker](https://docs.docker.com/get-docker/), `make`, and Python 3.9 or later. Everything else runs inside Docker.

```bash
git clone https://github.com/khaled-saiful-islam/learnosaur.git
cd learnosaur
make up       # the first start downloads the tools, so it takes a few minutes
make demo     # a family to test with. It prints the email, password and PINs
```

Open http://localhost:1001 and sign in with what `make demo` printed. Code changes show up by themselves.

| Address | What |
|---|---|
| http://localhost:1001 | The app |
| http://localhost:1002/api/health | The server |
| `localhost:1003` | Postgres. User, password and database are all `learnosaur` |

**If a port is taken,** or your Docker isn't allowed to use ports below 1024, change `WEB_PORT`, `API_PORT` and `DB_PORT` in `.env`, then run `make up` again.

**If `make up` fails,** `make logs` shows why.

## Do you need an AI key?

Not for most work. Without one you can use the demo family, the 126 ready-made games in the Games bank, sharing, playing and progress, and run every test. Games are read aloud with the device's own voice.

You need a key only to make new games with AI. Put it in `.env` as `ILMU_API_KEY`, then run `make up` again. Never commit `.env`.

To use another provider that speaks the OpenAI chat format, set `ILMU_URL` and change the model names in `backend/app/making/make.py`, `backend/app/making/checkers.py` and the other places that `grep -rn '"ilmu-' backend/app` finds. We've only tested ILMU's models, so run the trial (`python -m app.making.trial` in the `api` container) before you trust another one. It uses real AI, and that costs money.

## Where things are

| Folder | What's in it |
|---|---|
| `backend/app/` | The server, one folder per feature: `accounts`, `children`, `child_area`, `games`, `bank`, `making`, `progress`, `syllabus`, `voice` |
| `backend/app/access/` | Who may see what. Every request is checked here, never only on the screen |
| `backend/app/making/` | Making games with AI: the prompts, the checks and the limits |
| `backend/app/syllabus/data/` | The learning objectives, as data files |
| `backend/migrations/` | Database changes, in order |
| `frontend/src/features/` | The screens, one folder per feature |
| `frontend/src/ui/` | Shared pieces, such as buttons, fields and drawings |
| `e2e/` | Full journeys in Chrome, Safari's engine and Firefox |
| `docs/` | What we're building and why |

## Find something to do

Issues marked [good first issue](https://github.com/khaled-saiful-islam/learnosaur/labels/good%20first%20issue) are small and say where to look. For something bigger, open an issue first, so we can agree on it before you spend time.

## Make a change

1. **Look for its ID** in [docs/requirements.md](docs/requirements.md), such as `GAME-4`. If what you want to change isn't there, open an issue first so we can agree on it.
2. **Make a branch** from `main`, such as `fix/pin-pause`.
3. **Write the test first** and see it fail. Then write just enough code to make it pass.
4. **Try it in a real browser,** on a phone size too. Screens have to work at 390, 768, 1024 and 1440 px, and text is never cut off.
5. **Run the checks.** Both have to pass:

   ```bash
   make format   # fixes the style
   make check    # docs, lint, types and tests, with at least 80% coverage
   make e2e      # full journeys in real browsers. Needed when you change a screen
   ```

6. **Update the docs** in the same change, if the behaviour changed.
7. **Open a pull request** that says what changed, why, and how you tested it. Add a screenshot if it's a screen.

Commit messages look like `fix: the pause after 5 wrong PINs counts for the whole family (ACC-7)`. The type is feat, fix, refactor, docs, test, chore, perf or ci.

The checks don't run on GitHub yet, so please run them yourself.

## Rules that matter most here

Children use this app, so some things aren't up for debate:

- **AI never gets a child's name or results.** Only the year, subject, level, and topic or prompt.
- **A parent never sees a game whose answers haven't been checked.**
- **A child never sees a game their own parent hasn't shared.**
- **No real family's data** in tests, logs, docs or screenshots. Use the demo family.
- **No chat, adverts or outside links** in the children's area.
- **Syllabus objectives come only from the checked source** in [docs/curriculum.md](docs/curriculum.md), in our own words. Don't copy Cambridge's sentences.

Please ask before you add a dependency, change the database structure, or collect anything new about a child.

## Working with an AI agent

The repo is set up for it. Open Claude Code or another tool **inside this folder**, so it reads [AGENTS.md](AGENTS.md). `python3 scripts/resume.py` shows where things stand. The "owner" in those files is Khaled Saiful Islam, and the files about phases and approvals describe how the owner works. As a contributor you don't need to run the whole team: the steps above are enough.

## Found a security problem?

Please don't open a public issue. Write to the owner privately through their [GitHub profile](https://github.com/khaled-saiful-islam).
