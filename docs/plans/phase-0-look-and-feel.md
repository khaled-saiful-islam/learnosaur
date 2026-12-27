# Phase 0: Look and feel

**Approved:** yes, 2026-12-27

**Goal:** a clickable mockup of four screens, so the owner can approve the look before any app code is written.

**Result:** approved on 2026-12-27, in the Meadow colours. The brief, the idea and the full look are in [design.md](../design.md).

## Steps

### Task 1: Mockup

The owner reviews the mockup, so the `qa` subagent starts with Phase 1. Mockup code is for looking at only. Don't copy it into the app.

- [x] **Step 1:** Build the four screens in `design/mockup/`: parent home, make a game, the child's dashboard and one sorting game. Sample content only, nothing is saved.
- [x] **Step 2:** Click through everything in a real browser at 390, 768, 1024 and 1440 px. No cut-off or overlapping text, no errors, and it works by touch, mouse and keyboard.
- [x] **Step 3:** Give the owner a private link that opens on a phone: https://claude.ai/artifact/Ezr7KCd8KuscfovpYD2jF9
- [x] **Step 4:** The owner approves the look or asks for changes. Repeat until it's approved.

### Task 2: Get ready for Phase 1

- [x] **Step 1:** Record the approved look (colours, type, drawing rules, movement) in `docs/design.md` and as a decision.
- [x] **Step 2:** Create `docs/features.json`: one entry per requirement, with its phase, test steps and `"passes": false`.
- [ ] **Step 3:** Ask the owner to approve the detailed Phase 1 steps.
