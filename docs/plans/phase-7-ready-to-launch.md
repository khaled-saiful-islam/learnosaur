# Phase 7: Ready to Launch Implementation Plan

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** no

**Goal:** a family we don't know can use the app safely, and we can put it online, update it and bring it back after a problem.

**Architecture:** the same app, built once into images that don't change, behind one web server that does https. Emails go through one small module, so another email service is a change in one place. Nothing goes online in this phase until the owner says so: everything is tried on this computer first, with the same images.

**Tech stack:** Caddy for https and the security headers. The email service depends on question 1.

**Spec:** ACC-2, QUAL-2 and SAFE-5 in [requirements.md](../requirements.md), and their test steps in [features.json](../features.json)

## Questions for the owner

| # | Question | Suggestion |
|---|---|---|
| 1 | Which service sends the emails (check your address, new password)? | **Resend** or a similar one with a free plan. We haven't compared prices yet: the lead does that before you choose. It needs a domain and an account, which you make. |
| 2 | Where does it run, and under which name? | **You choose the server and the domain.** One small server is enough to begin with. The plan works for any with Docker. |
| 3 | Who checks the name "Learnosaur" and the use of Cambridge's codes? | **You, or a lawyer.** We can list what we use and where, on one page, to make that quick. |
| 4 | Who does the legal check of children's privacy (SAFE-5)? | **A lawyer who knows COPPA and GDPR.** We write down what we store, where and how long, and a first version of the privacy page. We can't replace the check. |
| 5 | How many games may one account make a day, once strangers can sign up? | **10 games, and one limit for all accounts together,** so a busy day can't cost more than you want. Now it's 30 tries for each parent, and nothing for everyone together. |
| 6 | May the app write down errors, without names or prompts, so we see problems before families tell us? | **Yes, in our own log files,** kept for 30 days. No outside service. |

## Global constraints

- Everything in the lists of earlier phases still holds.
- Never push, deploy, buy or create an account without the owner asking.
- An email never has a child's name, a PIN or a result in it.
- No reply says whether an email address has an account: not at sign-up, not at "forgot password".
- Secrets live only on the server. The app doesn't start online with a development secret.

## Who does what, and when

| Who | First | Then |
|---|---|---|
| `backend` | Task 1 | Task 2 |
| `frontend` | The pages for Task 1 | Task 4 |
| Lead | Task 3 | Task 5 |
| `reviewer` | | A security review of Tasks 1 to 3, on a fixed copy |
| `qa` | | Task 6 |

## Review focus

1. An old or used link in an email, or one for another account. (Task 1)
2. Somebody who tries many passwords, PINs or email addresses, from one place or from many. (Tasks 1 and 2)
3. A lost tablet that's still signed in. (Task 2)
4. A backup that nobody has ever brought back. (Task 3)
5. A family that has the old version open while the new one goes online. (Tasks 3 and 4)

## Tasks

### Task 1: Email check and new password (`backend`, `frontend`)

- [ ] Tests first: a link works once and for one hour, only for its own account. After a new password, all devices have to sign in again.
- [ ] Tests first: until the address is checked, a parent can look around and play, but not make games with AI.
- [ ] A new table for the links, stored scrambled. **This changes the database, so approving this plan is also a yes to that.**
- [ ] Both emails in plain English, also readable as plain text. In development they're written to the log and never sent.
- [ ] The pages, in the look of the app, at 390, 768, 1024 and 1440 px.

### Task 2: Safe with strangers (`backend`)

- [ ] Limits for signing up and for making games, as answered in question 5.
- [ ] "Sign out all devices" in a parent's settings, which also unlinks the children's tablets.
- [ ] Remember wrong tries by a scrambled form of the email, not by the email itself.
- [ ] The app refuses to start online if `SECRET_KEY` is missing, short or the one from the example.

### Task 3: Built once, updated safely, brought back (lead)

- [ ] Images for going online: no development server, no tests in them, not running as root.
- [ ] `make backup` and `make restore`, tried with a full family: the numbers before and after are the same.
- [ ] An update keeps the old version running until the new one answers, and one command goes back.
- [ ] `docs/going-online.md`: every step, and what to do when it goes wrong.

### Task 4: The web side of going online (`frontend`)

- [ ] `index.html` is never kept by the browser, the other files are kept for long.
- [ ] Security headers that allow only what the app needs.
- [ ] A friendly page when the server is down, and `/offline/page.html` at exactly that address.
- [ ] Installing the app and the offline page, tried over https on a phone and a computer.

### Task 5: Wrong answers, everywhere (lead)

- [ ] For each subject that's offered and each year, two new games with the real AI. Read every question. **Ask the owner for a token limit first.**
- [ ] A list of everything that was wrong, and a check for each kind.

### Task 6: Finish (lead, `reviewer`, `qa`)

- [ ] `reviewer` goes through the whole app as an attacker would. Fix what's real.
- [ ] `qa` runs every test step in `features.json` once more, in the owner's Chrome, on the images from Task 3.
- [ ] `make check && make e2e`. Then the owner decides about going online.

## How you'll test this phase

1. Sign up with a real email address, and follow the link.
2. Say you forgot your password, and choose a new one. Does your tablet ask you to sign in again?
3. Read the privacy page. Is there a word a parent wouldn't understand?

## QA and review log

| Task | Rounds | Real problems found | Tokens used |
|---|---|---|---|
