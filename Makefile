.DEFAULT_GOAL := help
COMPOSE := docker compose
RUN := $(COMPOSE) run --rm --build --quiet-pull
# Its installed packages live in an unnamed volume: about 170 MB that Docker would never delete.
DROP_WEB := $(COMPOSE) rm --stop --force --volumes web

.PHONY: help up down logs demo test test-now test-api test-web lint format docs e2e e2e-now check

help: ## Show these commands
	@grep -hE '^[a-z0-9-]+:.*##' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-10s %s\n", $$1, $$2}'

.env:
	cp .env.example .env

up: .env ## Start the app at http://localhost:1001
	$(DROP_WEB)
	$(COMPOSE) up --build --detach --wait

down: ## Stop the app. Your data is kept
	$(DROP_WEB)
	$(COMPOSE) --profile test --profile e2e down

logs: ## Follow what the app is doing
	$(COMPOSE) logs --follow --tail 50

demo: .env ## Add the demo family, or put it back to how it started
	$(RUN) api sh -c "alembic upgrade head && python -m app.syllabus.load && python -m app.bank.load && python -m app.tools.demo"

test: .env ## Run the server and screen tests
	@python3 scripts/wait_turn.py $(MAKE) test-now

test-now: test-api test-web

test-api: .env ## Run the server tests only
	$(RUN) api-test

test-web: .env ## Run the screen tests only
	$(RUN) --no-deps web npm run test

lint: .env ## Check style and types
	$(RUN) --no-deps api-test sh -c "ruff check . && ruff format --check . && mypy ."
	$(RUN) --no-deps web npm run lint
	$(RUN) --no-deps e2e-lint npm run lint

format: .env ## Fix style automatically
	$(RUN) --no-deps api-test sh -c "ruff format . && ruff check --fix . && ruff format ."
	$(RUN) --no-deps web npm run format
	$(RUN) --no-deps e2e-lint npm run format

docs: ## Check the docs
	python3 scripts/check_docs.py

e2e: .env ## Run the full journeys in a real browser
	@python3 scripts/wait_turn.py $(MAKE) e2e-now

e2e-now: .env
	$(COMPOSE) --profile e2e run --rm --build e2e; status=$$?; $(COMPOSE) --profile e2e rm --stop --force --volumes api-e2e web-e2e; exit $$status

check: docs lint test ## Everything that must pass before a commit
