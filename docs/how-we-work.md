# How we work

For AI agents and people. `AGENTS.md` holds the short rules; this file holds the detail and the reasons.

## 1. From idea to done

1. **Requirement:** it has an ID and the owner has confirmed it.
2. **Plan:** small steps, each one testable by the owner. A plan says `**Approved:** no` until the owner agrees, then `yes` with the date. Only the owner's own words change it.
3. **Test:** written first, and seen to fail.
4. **Code:** just enough to pass.
5. **Check:** run every check, then use the feature in a real browser.
6. **QA:** the `qa` subagent, which didn't write the code, checks it against the requirement and tries to break it. The lead fixes what it finds, then QA checks again. After two failed rounds, stop and tell the owner.
7. **Code review:** at the points marked in the plan, the `reviewer` subagent reads the code for security, structure and simplicity. The lead fixes what must be fixed, and QA re-checks what changed. If the lead disagrees on something important, the owner decides.
8. **Feature list:** `docs/features.json` has the test steps for every requirement. Set `passes` to `true` only after QA has run them all, and back to `false` if the feature breaks later. Never change or remove a step to make it pass.
9. **Docs:** updated in the same change.

## 2. What "done" means

- [ ] It does what the requirement says, including its acceptance check.
- [ ] Tests pass, and coverage is at least 80%.
- [ ] It was tried in a browser as an ordinary parent or child, not as an admin.
- [ ] Failures show a helpful message, and nothing is hidden or swallowed.
- [ ] Screens follow `design.md` and work at 390, 768, 1024 and 1440 px, with no cut-off text.
- [ ] No secrets, debug output or real family data were left behind.
- [ ] Docs and `progress.md` are up to date.

If something was skipped or failed, say so. Never round it up to done.

## 3. Code

- Organise by feature, not by file type. Files are usually 200–400 lines, 800 at most. Functions stay under 50 lines.
- Return new objects instead of changing existing ones.
- Return early instead of nesting more than 4 levels deep.
- Put limits, such as games per day, in configuration.
- Validate everything that enters the system: forms, API calls and AI output.
- Show people a friendly message, and log the detail on the server without personal data.

## 4. Tests

- **Unit:** scoring, levels and answer checks.
- **API and database:** especially who can see what.
- **Browser:** the two main journeys in the requirements, start to finish.

These access tests must always exist and pass:

- A child can't open an unshared game, even with its direct address.
- One family can't see or change anything belonging to another.
- A child can't reach a parent screen or parent API.
- A device without a signed-in parent shows no child's name.

## 5. AI inside the app

A wrong answer teaches a child something false, so this gets the most care.

- **Fixed shape:** the AI returns structured data, checked against a schema. Anything that doesn't fit is rejected, never patched by guesswork.
- **Separate checking:** the step that writes a question doesn't approve it. Code works out the answer where it can, as in arithmetic. Otherwise a second, independent check answers the question without seeing the first answer. If they disagree, the question is replaced.
- **Always an ending:** retries are limited. If a build still fails, the parent gets a clear message, keeps their prompt and doesn't lose one of the day's games.
- **Same test set every time:** keep sample requests for every subject and year, including unsuitable prompts. Run them before changing a prompt or model, and compare the results.
- **Traceable:** prompts live in versioned files. Each game records its prompt version, model, cost and syllabus objective.
- **Untrusted input:** a parent's text is passed as data, kept apart from our instructions.

## 6. Children's safety

- Collect the least data possible. SAFE-1 has the full list.
- Children see no chat, adverts, outside links or other families.
- Feedback is kind. A wrong move is explained, never mocked.
- No tricks to keep children playing longer. Rewards come from learning.

## 7. Working with coding agents

- One requirement at a time. Large, vague tasks end up half finished.
- If it isn't in the repo, the next agent can't know it. Write decisions down here, not only in chat.
- Any session may be the last. Tick steps as they're finished and commit after every task, so `scripts/resume.py` always tells the truth.
- Never rely on something only this session has: a running server, a temporary file, or a value typed by hand. `make up` must rebuild everything, and `make demo` must recreate the test family.
- When an agent makes the same mistake twice, add an automatic check if possible, or a rule in `AGENTS.md` if not.
- Remove rules that are out of date or that the code already makes obvious.
- Rules without exceptions belong in settings or checks. `.claude/settings.json` blocks reading `.env` files, asks before any `git push`, shows the project's state when a session starts, and runs the docs check before Claude Code finishes. Other tools need their own equivalent.

## 8. Why the repo is set up this way

**From published guidance**

| Choice | Based on |
|---|---|
| One `AGENTS.md` for every AI tool, loaded by `CLAUDE.md` | [AGENTS.md open format](https://agents.md/), [Claude Code docs](https://code.claude.com/docs/en/memory) |
| `AGENTS.md` is a short map, with detail in `docs/` | [OpenAI: harness engineering](https://openai.com/index/harness-engineering/) |
| Commands near the top, and Always / Ask first / Never limits | [GitHub: lessons from 2,500 repositories](https://github.blog/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/) |
| A pass or fail check, and settings for rules without exceptions | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) |
| A progress file, one feature at a time, and a feature list that starts as failing | [Anthropic: long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) |
| Requirements before plan, plan before code | [GitHub Spec Kit](https://github.com/github/spec-kit/blob/main/spec-driven.md) |

**A useful warning:** [one study](https://arxiv.org/abs/2602.11988) found that files like `AGENTS.md` didn't generally improve results and raised cost by over 20%. Agents did follow specific instructions well, but general overviews didn't help. So ours holds only rules an agent couldn't guess, and the docs check fails if it passes 100 lines.

**Our own choices**

- **Confirmed and Proposed labels**, so an agent never mistakes its own idea for the owner's decision.
- **"Not confirmed" sections**, so a guess never turns into a fact.
- **Separate answer checking**, because a wrong answer is this product's worst bug.
- **Few files.** Nested `AGENTS.md` files, custom skills and architecture docs wait until there's code that needs them.
