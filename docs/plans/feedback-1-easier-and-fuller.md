# Feedback 1: easier to handle, no empty pages

> **For agentic workers:** the lead runs this plan with the team ([how-we-work.md](../how-we-work.md#8-running-the-team)). Tick each `- [ ]` step when it's finished and checked. `qa` checks every task before its commit.

**Approved:** yes, 2026-12-29

The owner tested the app and gave ten points: "your job is to handle each of the feedbacks I gave you now". This goes before the rest of Phase 6. The trials wait on purpose: a game gets fewer questions here, and that changes what they measure and cost.

**Goal:** everybody sees at once what to do, every page fills its screen with something useful, and nothing is static.

**Tech stack:** nothing new. No new dependency, no change to the database.

## What the owner said, and what we make of it

| # | The owner's words, shortened | What we build | Task |
|---|---|---|---|
| 1 | Sign-up, sign-in and children's sign-in are confusing. After log out the children's names still show: insecure. | One page, two tabs. A child types only a PIN. No name anywhere before a password or a PIN. | 1 |
| 2 | "Waiting for a nest" shows all the games. Use pages, and let me drag a game to a nest. | One shelf of eggs with pages, for the nests too. Drag an egg into a nest, or tap **Put in a nest** on it. | 5 |
| 3 | Why can't I delete a question? | **Delete** on every question of a game. | 2 |
| 4 | **Suggest a prompt** feels fixed. It should be detailed enough for a super game. | AI writes a new, detailed idea each time. | 3 |
| 5 | Unnecessary gaps in the middle of the "Who's playing" and PIN pages. | One card in the middle: the picture and the job together. | 1 |
| 6 | The children's page has lots of empty space. It should be world class. | The child's own valley fills the screen, with the eggs in it. | 6 |
| 7 | 20 questions is too much. Make it about 12. | A new game has 10 to 12. An older one asks 12 of its questions each time. | 2 |
| 8 | "What children learn" is unorganised. Make it easy but professional. | Topics on the left, one open topic on the right. | 4 |
| 9 | Going from page to page is static. | Pages change with a short movement that says where you're going. | 7 |
| 10 | **Make a game** should be glowing and very attractive. | A golden egg that glows from inside, with light behind it. | 7 |
| 11 | The egg's design should depend on the subject: another design and colour for each. | Each subject's egg shows what it's about: sums, letters, a flask, a robot, a globe. | 7 |
| 12 | The golden egg's zigzag line isn't finished. | The crack goes from one side to the other. | 7 |
| 13 | It should glow only when you point at it. | The light comes on while someone points at it, reaches it with the keyboard or presses it. | 7 |
| 14 | The sign-in page doesn't match the background and looks weird. | One landscape, with the form on a sheet of paper that stands on the hill. | 1 |
| 15 | Changing between Parents and Children on the sign-in page flickers. | The page stands still and only the words change, with a soft movement. Checked in every frame that the browser draws. From "Create your account", which needs a taller paper, the picture glides instead of jumping. | 1 |

## Rules for every page

- **The owner's screen is 2560 px wide.** Our pages stopped growing at 1280, so half of it stayed empty. From 1800 px on, everything grows: text, eggs and page width. Check at 390, 768, 1024, 1440 **and 2560** px.
- **What someone came for is on the first screen,** without scrolling.
- **One page has one job.** A second job gets its own place or its own page.
- **Every list has an end:** one shelf at a time, with pages.
- **Whoever asks for less movement gets none,** and everything that can be dragged can also be tapped and reached by keyboard.

## Tasks

### Task 1: One door, and no names before a PIN (ACC-9, ACC-12, ACC-13)

- [x] The server gives no child's name before a PIN or a password, and a PIN says which child it is
- [x] One page with **Parents** and **Children**: sign in, create an account, PIN
- [x] The picture and the job stand together in one card, without a gap, at every width
- [x] `qa` tries to find a name from the outside

### Task 2: 12 questions, and any of them can go (GAME-6, SHARE-4)

- [x] A new game has 10 to 12 questions, of every kind (18 games by the real AI on 2026-12-29: all five kinds, each with 10 to 12)
- [x] A game with more asks 12 of them in a round, other ones each time, with every goal and every nest in it
- [x] The parent deletes a question. A child who's playing can still finish

### Task 3: Ideas worth playing (MAKE-3)

- [x] AI writes the suggestion: a story, what to practise exactly, which mistakes to set as traps, how it gets harder
- [x] Each tap gives another one, also built from other sentences. If AI is silent, code writes one that's detailed too
- [x] The lead reads 20 suggestions, and makes games from 5 of them

### Task 4: What they learn, one topic at a time (CURR-2, PROG-1, MAKE-12)

- [x] Topics by area on the left, one open topic on the right. On a phone a topic opens in its place
- [x] The same list for picking goals for a game
- [x] `qa` checks both

### Task 5: Shelves and dragging (SHARE-3)

- [x] One shelf for the games that wait and one for each nest, with pages
- [x] Drag an egg into a nest with a mouse or a finger, or use **Put in a nest**. **Take it out again** undoes it

### Task 6: A child's own valley (CHILD-1, CHILD-3)

- [x] The first screen is full: the child's dinosaur, the next game to play, the others on a path
- [x] What they've finished with 3 stars lives on in their valley

### Task 7: Moving from page to page, and the glowing egg

- [x] Forward, back, and an egg that grows into its own page
- [x] **Make a game** glows (MAKE-1)
- [x] An egg for each subject, also while a game is being made (QUAL-3)

### Task 8: All together, at the end

- [x] `make check` and `make e2e` pass
- [x] The lead looks at every page in the owner's Chrome, and shows the owner (2026-12-29)

## Found on the way, not part of this round

- **Make a game** and the lower half of a game's own page leave the right side empty on a wide screen. The owner didn't ask for it, so it waits for their yes.

## What comes after

The owner on 2026-12-29: first this feedback, then the [Games bank](games-bank.md), then the rest of [Phase 6](phase-6-three-more-subjects.md), and then the whole team stops.
