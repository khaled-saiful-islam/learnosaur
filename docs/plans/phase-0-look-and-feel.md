# Phase 0: Look and feel

**Approved:** yes, 2026-12-27

**Goal:** a clickable mockup of four screens, so the owner can approve the look before any app code is written.

**The owner's brief:** it must not look like another AI app. A different design architecture, world-class, easy to use, with a wow factor. Unique colour and contrast, artistic and elegant, and comfortable for the eyes.

## The idea

The app is a place, not a set of pages.

- **A game is an egg.** It's the same egg on every screen, and its shell shows the subject and level.
- **Each child has a nest.** Sharing a game means putting its egg in a nest. With at most two children, both nests always fit on the screen.
- **Making a game is finishing a sentence:** "A Maths game for Aina, at Medium level." Tap a word to change it. There's no chat box and no long form.
- **Eggs show results.** New is whole, played is cracked, and three stars means it has hatched.
- **In the first game, the child moves a long-neck dinosaur's head** to carry each egg to the right nest.

## The look

Cut paper and folk art, like a printed picture book.

- **Colour:** calm and low-glare. Large areas are soft, and bright colour is only for small things such as eggs and ornament. Contrast is at least 4.5 to 1 for reading text and 3 to 1 for large headings. Three versions to choose from: Meadow (soft green), Lagoon (soft blue) and Apricot (warm).
- **Dinosaurs:** dark, simple shapes with bright painted ornament.
- **Eggs:** each subject has its own colour and painted motif, so colour is never the only clue. A higher level has more ornament.
- **Type:** Bagel Fat One for headings. Andika for reading, because it was made for people learning to read.
- **Controls:** flat pieces of cut paper. No gloss, no fake depth.
- **Movement:** only when it answers a tap or shows something new.

The first version used glossy cartoon shapes and 3D buttons. It looked like an ordinary children's app, so it was replaced. The second used a strong pink sky, which the owner found hard on the eyes.

Left out on purpose: card grids, sidebars, chat boxes, sparkle icons, purple gradients and emoji.

## Steps

### Task 1: Mockup

The owner reviews the mockup, so the `qa` subagent starts with Phase 1. Mockup code is for looking at only. Don't copy it into the app.

- [x] **Step 1:** Build the four screens in `design/mockup/`: parent home, make a game, the child's dashboard and one sorting game. Sample content only, nothing is saved.
- [x] **Step 2:** Click through everything in a real browser at 390, 768, 1024 and 1440 px. No cut-off or overlapping text, no errors, and it works by touch, mouse and keyboard.
- [x] **Step 3:** Give the owner a private link that opens on a phone: https://claude.ai/artifact/Ezr7KCd8KuscfovpYD2jF9
- [ ] **Step 4:** The owner approves the look or asks for changes. Repeat until it's approved.

### Task 2: Get ready for Phase 1

- [ ] **Step 1:** Record the approved look (colours, type, drawing rules, movement) in `docs/design.md` and as a decision.
- [ ] **Step 2:** Create `docs/features.json`: one entry per requirement, with its phase, test steps and `"passes": false`.
- [ ] **Step 3:** Ask the owner to approve the detailed Phase 1 steps.
