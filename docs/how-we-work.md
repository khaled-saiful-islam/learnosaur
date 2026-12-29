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
- [ ] It was tried in the owner's real Chrome as an ordinary parent or child, not as an admin ([how](#trying-it-in-real-chrome)).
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
- On screens, use the shared pieces: `useLoad` to get data (it looks again when someone comes back to the page), `useGuarded` instead for anything about a family (the page closes if the server refuses), `useForm` or `useSave` to send it, `<Button>` for anything to press (it waits while something is being saved), `<PasswordField>` wherever the parent's password is asked for, `useBecomeParent` for whatever opens the parent area, `onLeave` for anything that mustn't stay behind when someone leaves, and `<Nickname>` to show a child's name in any script or length.

### Without internet

`frontend/public/sw.js` is a service worker: a small script the browser keeps, so it can answer when the internet can't.

- **What it stores:** the offline page in `frontend/public/offline/`, with its fonts, drawings and tab icon. Nothing else, so nobody gets old code and no family data stays on the device. It never touches `/api/`.
- **What it does:** every page still comes from the network. Only if that fails does it show the offline page, at the same address. That page looks for the internet every 5 seconds, then opens the address again. It never asks twice at once: on a slow line that would start the page over each time.
- **When the page arrives but the app's code doesn't:** `frontend/index.html` has a small message of its own, because on a first visit nothing is stored yet. It shows when the code is lost, or when nothing has opened after 10 seconds. As soon as the app opens, it's switched off for good. The built page holds the app's styles too (`stylesInPage` in `vite.config.ts`), because a browser paints nothing while a styles file is on its way.
- **After changing a stored file:** run the screen tests. One fails and gives the new `VERSION` for `sw.js`. Without it, devices keep the old page. The next time someone opens the app, the new version replaces the old one and deletes its files.
- **After changing the long-neck or the hills:** the offline page has its own copies, because the app's code isn't there. Make them again, then change `VERSION`:

```bash
docker compose run --rm --no-deps web npx vitest run src/offline -u
```

- **After changing `frontend/public/icons/icon.svg`:** make the other icons again, then change `VERSION`:

```bash
docker compose --profile e2e build e2e
docker run --rm -v "$PWD/frontend/public/icons:/icons" learnosaur-e2e node make-icons.ts
```

Browsers allow this, and installing, only on https and on `localhost`. A phone that opens the app over plain http on the home Wi-Fi gets neither. On this computer, the offline page also appears when the app is stopped.

## 4. Tests

- **Unit:** scoring, levels and answer checks.
- **API and database:** especially who can see what.
- **Browser:** the two main journeys in the requirements, start to finish.
- **Screen:** every test has a clock of its own, which only moves when the test waits, taps or types (`frontend/src/test/setup.ts`). So tap with `userEvent.setup()`, never with `userEvent.click()` alone, and let time go by with `pass(ms)` from `frontend/src/test/clock.ts`: a `setTimeout` that the test itself waits for never ends.
- `make test-api` runs the server tests with six workers side by side, each with a new database of its own (`backend/conftest.py`). One file alone is quicker without them: `docker compose run --rm api-test pytest -q --no-cov <file>`.

### Trying it in real Chrome

The owner wants what we build tried in a real browser, not a hidden one. Use the Claude in Chrome tools.

- **The lead** uses `localhost:1001`, as the owner chose. Chrome keeps one sign-in per address, so this signs the owner in and out too. Use the demo family, and never touch the owner's own.
- **An agent with its own copy** uses its own name with the copy's port, such as `http://qa.localhost:1111`. Chrome shares a sign-in between all ports of one name, so two people on the same name would sign each other out.
- **To sign in without Chrome's pop-ups,** run `fetch("/api/auth/sign-in", …)` on the app's own page with the demo parent, and store the `key` it returns in the `learnosaur_page` cookie. Test the real form too when the task touches it.
- **If taps do nothing:** Chrome has probably opened a pop-up of its own, such as "Save password?" or a warning about the simple demo password. Screenshots don't show it and we can't close it. Ask the owner to.
- **Phone sizes:** Chrome's window doesn't get as narrow as a phone. Open the app in a frame 390 px wide, on a page of the app itself. **Not for the way in:** on 2026-12-29 Chrome froze three times when a tab was tapped in such a frame, and never in a real window. The test browser doesn't freeze in one. Use a small real window there: `window.open(url, "small", "popup,width=390,height=844")`, from a click.
- `make e2e` still runs before every commit. It repeats many cases, in three browsers, but doesn't replace looking.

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
- **Traceable:** prompts live in versioned files: those for games in `backend/app/making/prompts/`, the one for ideas in `backend/app/making/ideas/idea.md`. Each game records its prompt version, model, cost and syllabus objective.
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

## 8. Running the team

The lead runs the whole project, without waiting for the owner to ask. That means doing several things at once: building a part, reviewing another, and keeping every agent busy with something useful.

**Before you wait for anything,** go through this list:

1. Which tasks are left, in this phase and the next?
2. Which of them can start now? (See "Safe to start now?" below.)
3. Who's free? Give each part to `backend`, `frontend` or yourself. If both engineers are busy and another part can start, bring in a second `backend` or `frontend`.
4. Is there nothing left that's approved? Finish the next phase's plan and ask the owner to approve it now.
5. Only when all of this gives nothing: wait, and tell the owner why.

**When to bring someone in**

| Moment | What the lead does |
|---|---|
| A task starts | Look at this task and the next two. Mark what can go on side by side. |
| A task goes to `qa` | Give the next safe part to `frontend` or `backend` straight away. QA working is never a reason for the others to stop. |
| The last task of a phase goes to `qa` | Ask the owner to approve the next phase, so its first tasks start while QA works. |
| Everyone is busy, and more can start | Bring in another `backend` or `frontend`, with its own copy and its own files. |
| QA reports problems | The lead fixes them. The agent on the next task carries on. |
| An agent finishes | Review its work, merge it, have `qa` check it, then hand out the next part. |
| A review step in the plan | Run `reviewer`, if the owner has said yes to that review. |

**Safe to start now?** Yes, if all four are true. Otherwise it waits.

1. It's in a plan the owner approved.
2. It needs nothing that's still being built, or what it needs is already agreed, such as an API.
3. It shares few files with other work, and each shared file has one owner.
4. It needs no new dependency, database change or decision from the owner.

Checking the final version, ticking features as passing and the whole-phase review always wait for everything else.

**Giving an agent its own copy**

1. Run `sh scripts/copy_for_agent.sh qa-task3 1051 <folder>`. It copies everything, including work that isn't committed, gives the copy its own ports and Docker name, and checks both. Don't make copies by hand.
2. Wait for "Ready" before starting the agent.
3. In the brief, say what to build, what's decided, which files others are changing, and what must pass at the end.
4. Note the copy in `docs/progress.md`, so a new session can find it.
5. The lead merges, runs every check on the merged project, and deletes the copy. Agents never commit.

**How many at once?** As many as there are parts that can go on by themselves, up to what this computer and the lead can handle:

- Three agents that run the app and its tests in Docker. With four, good tests fail because the computer is too slow. Only one browser run at a time.
- Agents that only read or write files, such as `reviewer`, come on top of that.
- If the lead can't review what comes back the same hour, that's one too many.

More agents never make up for a part that isn't clear. Agree the API and who owns each shared file first.

## 9. What we've learned

The lead adds a line after a task when something went wrong or took too long. Everyone reads this before starting. When a lesson becomes an automatic check, or stops being true, remove it.

| What happened | What we do now |
|---|---|
| Task 7 took three times as long as the others, because one person built the forms, the home screen and four drawings in a row. | Split a task before it starts, not when it gets slow. |
| A fix for one bug made a worse one: the ID added to stop a child being saved twice could replace a child. | A fix that adds something new is new work. First write down how it could go wrong: a lost reply, another tab, the same thing twice, the next thing straight after. Then test those. |
| The double-tap rule was corrected three times, because each test covered only the case that had been reported. | Test the rule, not the example. "Two taps do the same as one tap", tried on every button, found what single cases missed. |
| QA copied the project while the lead was still editing, so its first check failed for no reason. | Give QA a frozen copy. The lead carries on somewhere else. |
| QA's second round repeated the whole first round. | After a fix, QA checks the fix and what it touches. The full run comes once, before the commit. |
| About 50 deliberate mistakes were put into one task to test its tests. | Do that for the risky parts only: PINs, passwords, deleting, and who can see what. |
| Two agents changed the same shared files, so the lead merged them by hand. | Name one owner for each shared file in the brief. Save a copy of the starting point, so the merge can be automatic. |
| A password saved in the browser let a child into the parent area. 78 browser tests passed, because a test browser starts empty. | For any page that protects something, also try what a real browser does by itself: fill in a saved password, go back, keep an old tab open. |
| The first fix for that did nothing in Firefox, and two old tabs got round it. It looked for what's bad, in the one browser the lead had tried. | For anything that protects something: first list every way in, then allow only what's known to be good, check it on the server where you can, and try it in Chromium and Firefox. |
| The second fix had a rule for each way in, and QA found one more: a child could create an account, sign out, and use the saved password then. | When every fix needs another rule, stop. Look for one simple rule that makes the ways in stop mattering. Here: a saved password never counts. |
| That simple rule kept children out, but a parent who took the browser's suggested password couldn't easily get back in. | After making a rule stricter, follow the right person through it too, from sign-up to a week later. |
| Every task passed alone, but two parents changing one child on two phones undid each other's change. | In the last task of a phase, QA uses the app like a family for a week, on two devices. A form sends only what was changed. |
| Without internet the app was fine. With the connection lost halfway, or very slow, the screen stayed empty. | Test a connection three ways: gone, lost halfway, and slow. Leave the app's own timers on in one test. |
| The new "no internet" message could cover a working app, and couldn't be seen at all in the built version. | Something for emergencies needs two tests: it appears when it should, and never otherwise. Try it on the built app, because the development server loads files differently. |
| Browser tests failed at random when `make check` ran beside them: its report made the page reload. | A test that fails once has a cause. Run it the same way again, and read the server's log before calling it luck. Saving a file just before a run also reloads the pages, so leave files alone while tests run. |
| Copies for QA were made by hand each time, and went wrong three ways: files changed halfway, the agent started before its copy was there, and one copy could have replaced the owner's running app. | When a step is repeated, make it a script that checks itself: `scripts/copy_for_agent.sh`. |
| QA had already called the parent's old tab a small thing, and the lead left it. It was one of the ways in. | Before leaving a note for later, ask what it makes possible together with the other problems. |
| A browser test failed one time in six. It looked like bad luck, but the app was moving buttons while the page loaded, so a real tap could miss too. | Never run a test again just to see it pass. Repeat it until it shows what differs, and find out why. |
| A parent who tapped **Open** on a slow line and then went back could leave the parent area to open by itself, in a child's hands. QA had tested slow lines, and leaving pages, but not both at once. | For anything that opens or changes something after a wait, test "they went somewhere else meanwhile". When the reply comes, check that they're still there. |
| The first fix for that made the page notice when someone leaves. QA found three ways round it: the browser stores a cookie by itself, even for a page it only keeps in memory. | Something that protects must not depend on the page noticing. Look for one rule the server can check, before writing the first fix (D-21). |
| Three rounds of QA looked at the key to the parent area, and nobody looked at the typed password, which stayed in the box on a page the browser kept. | When you close a way in, list everything else that's left behind on the same page. The first fix emptied one box and broke Firefox. The one that worked was simpler: hide the page and load it again (`ui/startAgain.ts`). |
| Playwright's usual Chromium never keeps a page alive after someone leaves, so the test for it would have passed wrongly. | Browser tests now use the Chromium people have, and Safari's and Firefox's engines for what matters most. When a test can't fail, find out why. |
| The reviewers found a screens problem that five rounds of QA hadn't, by reading what happens between two steps. | Keep both: QA for what people do, a reviewer for what can happen in between. |
| The PIN page went "one step back" when it closed, which was right until a second page led to it. Then a child with the right PIN landed on the sign-in page. | When a new page leads somewhere old, follow the whole path to its end, and Back again. |
| A test robot taps faster than any person, and the app took it for a double tap. | Use `pause` from `e2e/family.ts` between two taps in the same place. |
| The lead and an engineer each drew the same game egg, and one drawing was thrown away. | A shared drawing gets one owner in the brief, before two people start. |
| ILMU's voice read "14" in Malay and "18" as "add in". It sounded fine to every test. | For anything a person hears or sees, check what really comes out. Turning the sound back into text found it. |
| Every board was being built for 10 to 15 questions when the lead worked out that a game was over in 3 minutes, not 5 to 10. | Try each promise with a number in it (minutes, sizes, limits) on the first version, not in the last task. |
| Tests counted to exactly 12, so longer samples broke 11 of them. | A test works a number out from the data. It writes one down only when the number is the rule. |
| A stricter rule for new games made the stored ones stop opening. All 620 tests passed, because each test starts with an empty database. The running app showed it. | A rule for something new goes where it's made, not where it's read. After changing what's stored, open something that was stored before. |
| QA was asked to look at the change with `git diff`, but a new copy has one starting commit, so there was nothing to see. | Name the new and changed files in the brief. |
| Sharing looked first who had the game and then saved the new list, so two parents pressing at once lost one of them, and both screens said it worked. We'd learned this in Phase 1, for a child's details. | A save that replaces something says what it replaces, and the server refuses if that has changed. Ask this of every new "save" when the API is agreed. |
| The double-tap guard looked at when the page handled a tap, not when the finger came down. On a slow phone **Delete** twice could press **Delete Aina**. QA had only seen a test fail on a busy computer. | Slow the computer down on purpose when testing what depends on time. Use the event's own time, not the clock. |
| Two copies ran all their browser tests at the same time. Docker ran out of memory, pages crashed, and 12 good tests failed. | `make e2e` now waits until any other copy has finished (`scripts/wait_turn.py`). It happened again with `make check` beside it, so that waits too. "Target crashed" means memory, not a bug: run those tests again alone to be sure. |
| With four sets of tests at once, the server tests took 3½ minutes instead of 1¼, and a test with a 5-second limit failed. | At most three sets at a time, agents included. Give a test that builds the app 30 seconds. |
| "100" broke into "10" and "0" on a small flower. Nothing was cut off, so every test passed, and a child would have read two numbers. | `expectNothingCutOff` (`e2e/looks.ts`) now also fails when a short word is split over two lines. It found two more at once: **Play** and a child's name, with large text. |
| Margins, buttons and small pictures doubled together with the words when someone made the text larger, and left the words no room. | On a narrow screen, give only the words a size in `rem`. What stands around them gets pixels. |
| The owner signed out and found only a form for an email, so the children couldn't get in. It was what the rule said, and QA had passed it. Nobody had asked what a family does next. | At the end of each journey, look at the last screen as the person who uses it next. For us that's often the child. |
| A step was added to a page's address (`#parents`), and leaving it didn't count as leaving, so a late reply could have opened the parent area for a child. | When something new can be opened or closed, try the late reply there too (`late-reply.spec.ts`). |
| Seven new phrases gave "not found" in the running app, while every test passed. The server restarts by itself when a `.py` file changes, but not for a `.json` file. | After changing a data file in `backend/app`, run `docker compose restart api`. Then ask the running app for the new thing. |
| The bank's changed games weren't in the running app after `docker compose restart api`. A restart keeps the command the container was made with, and `docker-compose.yml` had a new one. The lead had already told `qa` they were in. | After a change to `docker-compose.yml` or to what the server loads when it starts, use `make up`. Then ask the database, or look at the page, before saying it's in. |
| The reviewer was to wait for the whole phase, while most of it had been finished for hours. | Reading needs no Docker. Start the reviewer on a fixed copy of what's committed, while the rest is being built. |
| Three people had each guessed how wide a letter is, and all three guesses differed. The lead's first "better" rule took the widest digit for all ten, and made numbers smaller than they need to be. | Measure in the real browser before replacing a guess, and test whole words both ways: too tight breaks them, too careful shrinks them. |
| A new test for a fixed mistake passed with the mistake still in. | Put the mistake back once and watch the new test fail. |
| QA found a bug that the merge had already fixed, because its copy was from before. | Merge first, then make QA's copy. If QA must start earlier, tell it what's still coming. |
| While QA did its last round, both engineers had nothing to do. The next phase's plan had been ready for hours, but the lead was going to ask for approval only after QA. The owner had to point it out. | Ask for approval of the next phase when the last task goes to QA. Go through "Before you wait for anything" in section 8. |
| Four nests' names broke in half with large text, though the calculation and its test said they fit. The calculation counted the spaces in pixels, and the page made them double. | A number that a calculation and a page both need is written once, and both use that one (`ROOM` in `boards/sort/place.ts`). Test large text with the real games of every type, not only with made-up long words. |
| QA compared 288 objectives with the document in four minutes, without Docker, and found 24 to improve. | Checking words needs only a reader who hasn't seen how they were written. Give it the source and the result, never your reasons. |
| Before planning the AI games, the lead asked four models for six games each. It took half an hour and changed the plan: a third of the games had a wrong answer. | Try the riskiest part for real before writing its plan. |
| `make check` failed with 22, then 66, then 48 screen tests, a different set each time, while the team's other tests ran. Their clock also ran by itself, so "150 ms later" was half a second on a busy computer, and a test that ran out of time went on clicking inside the next one. | A test's clock moves only when the test says so (`vi.useFakeTimers()` without `shouldAdvanceTime`). When different tests fail each time, find what they share instead of running them again. To prove the fix, keep every processor busy and run them. |
| Looking only at "is the answer right?", the lead found nothing wrong in 20 AI games. Reading the reasons too, one by one, showed false ones, and a game nobody could play. | Read what a child reads, all of it. Then turn each fault into a fixed test for the checker (`requests/checks.json`) before changing anything. |
| The checker saw all questions at once, in the writer's order: first everything for one nest, then the other. It guessed from that. | Give a checker one question's worth of help, never the pattern. Mix the order. |
| "Report every step that's left out" also threw away good short reasons. | Count both: faults found, and good things lost. |
| Prompts kept asking the writer to put cards in order and to avoid two right pairs. It went on making mistakes. | What code can do for certain, code does. Ask a model only for what's left. |
| A model refused a good request once in three times. One try had looked fine. | Models answer differently each time. Run each request several times before believing a result. |
| The full browser run said "exit 0", and one test had failed. The command ended with `echo`, so the failure got lost. | Pass on the exit code, and read the numbers (`333 passed, 1 failed`) before saying it's done. |
| Browser tests sometimes lost the first thing they typed. In development React runs some steps twice, so the heading took the focus back. | `typeIn` (`e2e/family.ts`) checks that the text arrived. Before calling it a test's problem, prove that a person can't have it too. |
| Pictures sent as attachments never reached the owner, who works in a terminal. | Open what the owner should see in their Chrome, and say where it is. |
| If the checker left a question out, or named one that doesn't exist, the code took it as "nothing wrong". | Silence is never a yes. A check that's missing or can't be read counts as failed. |
| Code that "puts cards in the right order" also acted on questions it only half understood, and made right ones wrong. | Code that changes something acts only on whole sentences it knows, and leaves the rest alone. |
| One question with a very large number could have kept the server busy for minutes. | Whatever is found by trying gets a limit. Then try many thousands of random questions and time the slowest. |
| All our own tests passed, and the reviewer still found four serious mistakes, by writing small tries of its own. | Ask the reviewer to try things, not only to read. |
| A game asked three questions twice. There was a check for doubles, but it moved them, and the next line counted on their place. | A test for "no doubles" also looks at what's kept, and in which order. |
| The voice's words were right on paper, and "three tenths" still sounded like "three tens". | Listen to every new kind of text (`python -m tests.voice.listen`) before calling it done. |
| An AI game sorted "4 × 9" into "4 times table". Every answer was right, and a child only had to look for the 4. | Ask of each game: what does the child have to know to get this right? If the answer is on the screen, it isn't practice (`making/given_away.py`). |
| On the owner's screen, 2560 px wide, dark words stood on the dark hill. Our tests stopped at 1440 px. | Look at each new page at 2560 px too, and use `expectDarkWordsInTheSky` where there are hills. |
| A tab didn't take clicks or typing after a sign-in: Chrome was asking to save the password. | After signing in through the browser tools, go on in a new tab. It has the same session. |
| The lead gave an engineer a rule that went further than what the owner had approved. The engineer compared it with the decision, and asked. | Copy the decision's own sentence into the brief. If you have a better idea, ask the owner, don't slip it in. |
| QA found a bug in files an engineer had open. The lead began to fix it too. | A bug goes to whoever has that file open, with what you found out about it. |
| "78 days: 11 weeks 1 day, not 10 weeks 8 days" passed the code, the checker and the lead's first reading. Both are 78 days. | When you read a game, look at the wrong answers too: could one of them be right? |
| A rounding game failed three times in a row, because the AI made ten nests and never heard that four is the most. | Whatever we throw away, tell the AI why, also when it's the whole answer. |
| "Which is not 10?" was marked right for 7 + 3: a rule that didn't understand the "not" went on without it. | Code that reads words has to understand all of them, or say that it can't tell. Test each rule with a "not" in front. |
| The owner was asked about one rare password case three times, and had enough of it. | Decide small, rare cases yourself, write them down in `decisions.md`, and mention them once. |
| The lead read 61 games and found no answer that couldn't be given. Then QA got "4 + ?" with 6, under a title that didn't say 10. The same pairs were in the lead's games, where the title did. | Ask of every question: what if the title, or the one before it, weren't there? And let somebody else than the maker look at real games. |
| The checker found a second right answer 3 times out of 5. Told to judge each choice by itself, it was 5 out of 5. | One try with an AI proves little. Ask the same thing five times, before and after a change. |
| Trying a change on the AI costs tokens and minutes. | First put all questions of earlier trials through the new code. It's free, takes seconds, and shows good questions that would be lost. |
| The lead joined an engineer's patch as soon as the file was there. It was unfinished: two fixes were missing, and QA already had a copy with it. | Join a patch only after its owner says it's finished. An unfinished one gets another file name. |
| QA got three levels for one topic, and most questions fitted all three. Each level had only been read by itself. | Read things that should differ next to each other: three levels, two years, two runs. |
| Two screen tests failed once on a busy computer. They waited one real second, and got no turn in it. | Every screen test now has a clock of its own (`frontend/src/test/setup.ts`). To prove such a fix, freeze your own test processes; don't load everyone's computer. |
| The lead's quick style check looked at one folder, and an unused line elsewhere went by. | A quick check covers everything, or says what it leaves out. `make lint` comes before every commit, also in a scratch copy. |
| The writer made the same mistake in three rounds: 38 of 38 questions had the slip put right beside it. We threw them away and never said why. | Whatever can't be read is told to the writer too, one of each kind first. And if code can put it right, let code do that. |
| "A torch makes a shadow" was wrongly called false. One checker doubted it, so it was dropped. The writer asked it again in the next round, and then it got through. An egg even came back in the other nest. | What a checker isn't sure of never comes back into the same game. Asked often enough, any checker says yes one day. |
| A checker that got no answer was asked the same nine questions once more, and it nearly never helped. One hard question kept it thinking. | The second time, ask in small parts. Only the part with the hard question is lost. |
| The voice read "Yesterday I ___ my toy" as "what what what". No test had a gap of three lines, because Maths uses two. | A new subject has new kinds of text. Take twenty real questions of it and listen to them, before it's switched on. |
| Two browser tests failed as soon as English was switched on. They had counted on Maths being alone. | A test says itself which subjects there are, or works with any number of them. |
| A child was told that 700 isn't divisible by 5. Code could work that out, and did so for sorting games, but nobody had asked it for matching. | When code learns to judge something, look at every kind of game that could use it, not only the one with the fault. |
| Our own example in the empty box, "their and there", is for Year 4. A parent of a younger child who used it got something else. | An example is a promise. Try it for the youngest and the oldest child. |
| For a day, all the joined work was only in a scratch folder. | After each join, keep a local branch of it in the project's own repo. |
| The lead read 24 English games question by question and called them right. QA read them again and found a whole game whose wrong line was always the shortest: you see that only when you look at all its questions together. | Read a made game twice: each question by itself, then the game as a child who wants to win without thinking. |
| Four new rules for dropping questions were ready in an hour. | Before a new rule goes in, run old and new code over all stored trial games and read the difference. This time it was exactly the 15 questions QA had named, and no good one. |
| After all tests and six rounds of QA, two real games in the owner's app still showed a crash and a false reason. Our tests use questions we thought of; the AI writes others. | After a change to making games, make one or two real ones in the app, read every question, and turn what's wrong into a test. |
| The first check of letters was right about all 7,468 stored explanations, so the lead committed it. QA then wrote true ones as a parent would, and it called 59 of 187 untrue. | A check in code that can say "untrue" judges a sentence only if it can read all of it. Somebody else writes the true examples, before the commit. |
| A browser test tapped the first flower "until that's wrong". The flowers are shuffled, so about one full run in six won that game and failed. | A test never waits for luck. It knows the right answer, or can also go on when it wins. When a test fails now and then, work out how often it should. |
| The owner signed out and still saw the children's names. It was built on purpose, so a child could come in with one tap, and QA had passed it. | After signing out, nothing about the family shows, however handy it would be. Ask of each page that isn't locked: what does a stranger learn here? |
| The owner found signing in confusing and four pages half empty. Each had been checked at 1440 px, and the owner's screen is 2560 px wide. | Each page has one job, in the middle, with its picture beside it. Look at it at 2560 px, with as much on it as a real family has after a month: 40 games, not four. |
| The sign-in card had its own picture and its own green, and looked pasted onto the page. A cream egg then vanished on cream paper, and so did a tick box. | A page is one picture: draw things into the landscape, not on top of it. When a background changes, look at everything pale or dark that stood on the old one. |
| A message appeared above the PIN pad and pushed the numbers down, so a child's next tap missed. It failed one run in three, and only on a phone. | Keep room for the longest message above anything people tap fast. |
| Pages began to move, and leaving a page was only noticed once the movement had started. On a busy phone a new parent area opened after the parent had walked away. | What must stop when someone leaves is told first, and the page moves afterwards (`onLeaving`). Opening for another person never waits for a movement. |
| The parent's password was safe against a late reply, and QA had checked it for days. The new PIN page did the same thing without that protection, and what a parent wrote about a child stayed in the browser after signing out. | When something new does what we once made safe, use the same code for it (`useOpenArea`). After signing out, look in the browser's own storage, not only at the page. |
| The lead's own instructions started browser runs directly, past the queue that keeps two from overlapping. 47 tests failed, and three of them were real. | Everything heavy goes through `scripts/wait_turn.py`, also when only a few journeys run. After "crashed" or a time limit, look at `uptime` before the code. |
| The lead's own quick test runs, started beside browser journeys, made a browser crash and seven good journeys fail, twice in one day. | While journeys run, the lead reads, writes or tries the AI. A run of more than about 15 seconds goes through `scripts/wait_turn.py` too, also the lead's. |
| "Suggest an idea" worked in every test, and on a phone nobody could see it: the idea came behind the bar at the bottom. | When a button changes something further down, look at it on a phone's height, 664 px, and ask what a thumb and eyes see. |
| 96 games from our trials were lying in a folder while the plan counted what new ones would cost. The owner had to say it. | Before making something new, look at what's already there. |
| A second reader solved 777 questions of the ready-made games without seeing our answers. All were the same, and the reader still found 84 to improve: a right answer that was always the smallest, or the only round one. | Let somebody solve a game blind, and ask how one could win without knowing anything. |
| 17 good journeys failed with time-outs: seven test browsers ran beside eight copies of the app. A list of names with an empty one in it had also made "a few journeys" into all 508. | `--workers=4` when several copies are up. Read the number in "Running … tests" before you walk away. |
| "A name is cut off" failed now and then. The lead guessed that a nest is drawn a moment late, made the check repeat for 1.5 seconds, and it failed again. The recording of that run showed the cause: a nest grows while its name is read out. | Open the recording of a failed journey (`test-results/…/trace.zip`) before you explain it. A repeat that makes a failure rarer hasn't explained it. The check now measures nests at their normal size (`e2e/looks.ts`). |
| A test looked for the child's ID "a1" in what the browser keeps, and a random ID has those letters one time in nine. | Something that must be gone gets a name in the test that nothing random can contain (`notes.test.tsx`). |
| **Play** was cut off on a short phone, was fixed by making everything a little smaller, and was cut off again with one more star. | Free a whole line instead of shaving pixels, and write the check for every size and every case at once (`e2e/valley.spec.ts`). |
| A good journey found a white page. The lead was splitting a file in that very second, and journeys read the live folder while they run. | Journeys run in a copy that nobody edits: bring it to the newest commit, and start them there. |
| Three parts were tested alone and joined. Then a journey that none of them had run still picked a goal the old way, on a page that now starts closed. | After joining, run **every** journey once early, not only those of the parts. When a page changes how it starts, search the journeys for what they tap there. |
| Every answer in the bank was right, and three readers had said so. But in 11 maths games a child could win by always tapping the middle or the biggest number. `qa` saw it by reading whole games, not single questions. | Look at what all right answers of a game have in common. `tests/bank/test_real_games.py` does it for numbers. When a fault turns up in one game, measure it in all of them the same day. |
| A journey found two nests where it expected one, because the page had scrolled by itself. The app hadn't done it: Playwright scrolls when it has to try a tap again, for example because the button is still sliding in. | If a journey needs a certain part of the page in sight, scroll there first. What Playwright did on its own is in the recording (`trace.zip`), in the log of that tap. |
| `qa` lost a parent's sentence in three ways after the lead had fixed one. The rule was written twice, and only one place was changed. | When `qa` finds a loss, list every way out of that state and test each one. Put the rule in one place (`withBoxKept` and `withOwnKept` in `draft.ts` now share theirs). |
| A test kept its notes in the page's own storage. Then the page learned to forget everything at sign-in, and the test failed. | A test keeps what it saw outside the page (`page.exposeFunction`). |
| Two games were made while one of ILMU's models was silent. Nothing came of them, and the unanswered questions cost about 135,000 tokens. | Real AI starts with one tiny question to each model. `app.making.trial` now asks it by itself, and stops when one is silent. |
| Every answer in three Science games was right. Side by side, Easy, Medium and Advanced were the same game with other animals. | Make the same goal at all three levels and read the games next to each other. A level is judged by comparing, not by reading one. |
| Our instructions said "never the Sun in their eyes". The writer and both checkers still let one through in the first game about the senses. | What could hurt a child is never only an instruction to an AI. Code checks it too, and is first tried on all stored questions: it has to find the bad one and leave the good ones. |
| The lead wrote 20 games by hand and checked each question. Then `qa` showed that in seven of them the reason under one question answered another one. | A child gets the questions in a mixed order. After writing a game, read each reason and ask which other question it answers. |
| Back went to the top of the page in real Chrome, while the test passed: there the page was first high, then short, then high. | A test that imitates the browser proves little about the browser. Look at it there once before you call it done. |
| Matching about nature and computers failed for days, and longer waiting didn't help. A model had every answer to choose from for every question, and thought about each. | Before waiting longer or paying more, make the question smaller. Seven pairs at a time took 15 to 57 seconds (D-30). |
| The sign-in page flickered between its two tabs, and the owner was the first to see it. The notes said "always in the same place", but no test asked. | What a note promises about a screen needs a test. For a movement, compare **every frame** (`e2e/frames.ts`): that found one bad frame of 1/60 second, which no screenshot shows. |
| The flicker was fixed between Sign in and Children, and tested only there. `qa` tapped the same tab from "Create your account" and the whole picture jumped 37 pixels. | A fix belongs to the control, not to the page where somebody saw the fault. List every page that has the same tab or button, and try it from each. |
| A browser moves a picture of a thing, and that picture lies up to half a pixel beside the real one. | Only give a `view-transition-name` to what goes away or travels. What stays on both pages gets none. |
| Three times we told the writer in words what Medium and Advanced mean, and three times the games were easy: the same reason six times, "a consumer" right in nine of twelve, or an IF that was always true. | An AI hears a rule about one question, and forgets it about the whole game. What only shows across a game is counted in code (`levels.py`). |
| `qa` wrote 12 new examples of what could hurt a child, and our list of words let all 12 through. The checking model had only a line about it in the middle of others. As a question of its own, with a field it must fill in, it stopped all 12. | A list of words only knows yesterday's examples. For what matters most, ask the model one separate question and refuse an answer without it (`hurts`). |
| With a third subject the buttons for the years no longer fitted beside the title. In Year 4 they jumped to the next line, away from the finger. | Things that change their width and things people press don't share a row. Look at a page with all five subjects before the third one comes. |
| Two journeys broke when Science came: a game was called "What comes next?", and the journey looked for a button with "Next". | A journey that finds a button by its name asks for the whole name (`exact: true`) wherever our own titles can stand. |
| One test game was meant, and 24 were made: the list with that one game had been put together but never saved. It went 320,000 tokens over the owner's limit, and nobody would have seen it before the bill. | What costs money has its limit in the code, not in our heads. `app.making.trial` takes every wish only with `--all`, and stops at `--at-most`. Before a paid run, print what it's about to do. |
| A helper that ran the tests always ended with "0", also when tests failed, because `grep` was the last command in the line. | After writing a check, break something on purpose and see it fail once. |
| The title moved beside the Back button, and on a narrow phone with large text it left the page. A picture at one size had looked better than before. | After moving something in a page's top, run all journeys of that page before showing it. They look at 360 px and at text twice as large. |
| Two readers with real AI and the lead let "food starts to break down in the stomach" through. `qa` found ten such half-truths by asking of each reason "is every half of this true?". | Checking an answer isn't checking what's said about it. Read the reasons apart from the questions, and name the half-truths that people believe in the instructions. |
| Three rounds of clearer words and stricter rules still left about 7 faults in 100 Science questions. Only at the end did we test whether our checking models could see such faults at all: of six, they found three. | Before paying for another round, plant the faults that are left and see whether the checkers find them. If they can't, it's a choice for the owner, with the numbers and a way out, not another round. |
| The owner read "qa 3: read AI Computing games, finished" and asked whether Computing was done. The helper had moved on to Science hours ago, but kept the name of its first job. | Name a helper after its role ("qa 3"), never after one job. |
| The last check stood still for over an hour. The lead ran `make check` through `scripts/wait_turn.py`, but `make check` takes a turn itself, so it waited for its own. | `make check`, `make test` and `make e2e` are run as they are. Only other heavy commands go through `scripts/wait_turn.py`. A minute after starting something slow, see that it's really moving. |

## 10. Why the repo is set up this way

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
