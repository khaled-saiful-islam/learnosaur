# Phase 0: Look and feel

**Approved:** yes, 2026-12-27

**Goal:** a clickable mockup of four screens, so the owner can approve the look before any app code is written.

**The owner's brief:** it must not look like another AI app. A different design architecture, world-class, easy to use, with a wow factor.

## The idea

The app is a place, not a set of pages.

- **A game is an egg.** It's the same egg on every screen, and its shell shows the subject and level.
- **Each child has a nest.** Sharing a game means putting its egg in a nest. With at most two children, both nests always fit on the screen.
- **Making a game is finishing a sentence:** "A Maths game for Aina, at Medium level." Tap a word to change it. There's no chat box and no long form.
- **Eggs show results.** New is whole, played is cracked, and three stars means it has hatched.
- **In the first game, the child moves a long-neck dinosaur's head** to carry each egg to the right nest.

Left out on purpose: card grids, sidebars, chat boxes, sparkle icons, purple gradients and emoji.

## Steps

### Task 1: Mockup

- [ ] **Step 1:** Build the four screens in `design/mockup/`: parent home, make a game, the child's dashboard and one sorting game. Sample content only, nothing is saved.
- [ ] **Step 2:** Click through everything in a real browser at 390, 768, 1024 and 1440 px. No cut-off or overlapping text, no errors, and it works by touch, mouse and keyboard.
- [ ] **Step 3:** Give the owner a private link that opens on a phone.
- [ ] **Step 4:** The owner approves the look or asks for changes. Repeat until it's approved.

### Task 2: Get ready for Phase 1

- [ ] **Step 1:** Record the approved look (colours, type, drawing rules, movement) in `docs/design.md` and as a decision.
- [ ] **Step 2:** Create `docs/features.json`: one entry per requirement, with its phase, test steps and `"passes": false`.
- [ ] **Step 3:** Ask the owner to approve the detailed Phase 1 steps.
