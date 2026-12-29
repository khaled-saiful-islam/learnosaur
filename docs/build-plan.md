# Learnosaur build plan

**Status:** approved by the owner on 2026-12-27. Each phase's detailed steps still need their own approval.

Eight small phases. Each one ends with something you can open and test, and the next starts only when you're happy. Detailed steps are written one phase at a time, so later phases can learn from earlier ones.

**Covers** lists the requirements a phase finishes. **Starts** lists the ones it begins and a later phase finishes. [features.json](features.json) has the test steps for each one.

## Phase 0: Look and feel

- **You get:** clickable mockups of four screens: parent home, make a game, the child's dashboard, and one game.
- **You test:** open them on your phone and computer, then approve the look or ask for changes.
- **Why first:** changing a mockup is cheap, and children judge the app by how it looks and moves.
- **Starts:** QUAL-3 (the design).
- **Detailed steps:** [plans/phase-0-look-and-feel.md](plans/phase-0-look-and-feel.md)

## Phase 1: Family accounts

- **You get:** parent sign-up, up to 2 children, PINs, and an empty dashboard for each child, installable as a PWA.
- **You test:** sign up, add two children, enter as a child on your phone, then try to get into the parent area without the password.
- **Starts:** ACC-2 (email and password, but no emails sent), ACC-11 (changing the year).
- **Covers:** ACC-1, ACC-3, ACC-4, ACC-5, ACC-6, ACC-7, ACC-8, ACC-9, ACC-10, CHILD-1, CHILD-5, QUAL-1, QUAL-3, QUAL-4, QUAL-5, SAFE-1, SAFE-2, SAFE-3.
- **Detailed steps:** [plans/phase-1-family-accounts.md](plans/phase-1-family-accounts.md)

## Phase 2: Play and share

- **You get:** all five game types, filled with sample Year 3 Maths content we write by hand, plus a few Year 1 items to test playing by listening. No AI yet.
- **You test:** play each one as a parent, share it with one child, then play it as that child. Is it fun? Would your child play it again?
- **Why before AI:** if a game isn't fun with good content, AI can't fix it.
- **Starts:** SHARE-4 (unshare).
- **Covers:** ACC-11, ACC-12, ACC-13, GAME-1, GAME-3, GAME-5, GAME-6, GAME-7, GAME-8, SHARE-1, SHARE-2, SHARE-3, SHARE-5, SHARE-6, CHILD-2, CHILD-3, CHILD-4.
- **Detailed steps:** [plans/phase-2-play-and-share.md](plans/phase-2-play-and-share.md), approved on 2026-12-28

## Phase 3: Maths syllabus

- **You get:** every Maths objective for Years 1–6, in plain words, on the child's page. In Phase 4 a parent picks from the same list. English follows at the end of Phase 4, so AI starts sooner (D-25).
- **You test:** compare a few years with the Cambridge document, and check the wording makes sense to a parent.
- **Starts:** CURR-1, CURR-2, CURR-4, CURR-8 (one of the five subjects), MAKE-10, MAKE-11 (the list, without making a game or progress).
- **Covers:** CURR-3.
- **Detailed steps:** [plans/phase-3-maths-syllabus.md](plans/phase-3-maths-syllabus.md), approved on 2026-12-28

## Phase 4: Make games with AI

- **You get:** the full flow: pick objectives or skip, write or suggest a prompt, set the level, watch it build, play, fix, share. First for Maths, then the English syllabus and English games.
- **You test:** make games for different years and subjects, and try to break it with silly or unsuitable prompts.
- **Before choosing the AI model:** ILMU and at least one other model get the same test requests. We compare wrong answers, speed and cost.
- **Covers:** MAKE-1, MAKE-2, MAKE-3, MAKE-4, MAKE-5, MAKE-6, MAKE-7, MAKE-8, MAKE-9, MAKE-10, MAKE-12, MAKE-13, GAME-2, GAME-4, SHARE-4, CURR-6, CURR-9, CURR-10, SAFE-4, COST-1, QUAL-6.
- **Detailed steps:** [plans/phase-4-make-games-with-ai.md](plans/phase-4-make-games-with-ai.md)

## Phase 5: Progress

- **You get:** the syllabus map for each child: not practised yet, practising, or doing well. The same marks appear when picking objectives.
- **You test:** play as a child, then check the parent's view matches what happened.
- **Covers:** CURR-7, CURR-11, MAKE-11.
- **Detailed steps:** [plans/phase-5-progress.md](plans/phase-5-progress.md)

## Phase 6: Science, Computing and Humanities

- **You get:** the other three subjects, working everywhere.
- **You test:** make and play a game in each one.
- **Needs first:** the latest Science edition checked, and a readable Humanities document. If Humanities can't be found or doesn't suit games, I'll suggest a swap.
- **Covers:** CURR-1, CURR-2, CURR-4, CURR-5, CURR-8. Before these comes the [Games bank](plans/games-bank.md): BANK-1, BANK-2, BANK-3, BANK-4, BANK-5, BANK-6, BANK-7, BANK-8.
- **Detailed steps:** [plans/phase-6-three-more-subjects.md](plans/phase-6-three-more-subjects.md)

## Phase 7: Ready to launch

- **You get:** the email check and password reset, a security review, backups, a wrong-answer check across every subject and year, and a tested deployment.
- **Don't forget:** read every email for plain English (QUAL-4 passed before there were any). Installing and the offline page work only on https. Send `index.html` with `Cache-Control: no-cache`, or people keep an old version after an update. Serve `/offline/page.html` at that address, without a redirect. Allow the small script and the styles inside `index.html` in the security headers. Decide what families see when the server is down: now it's the host's own error page.
- **From the server review, before real families:** keep `SECRET_KEY` safe and never change it, because every password and PIN stops working without it. Limit how many accounts one person can create, or the daily limit on AI games means nothing. Give parents a way to sign out a lost tablet, which otherwise stays linked for a year. Remember wrong tries by a scrambled form of the email, so an email isn't stored again when someone tries to sign in after deleting their account.
- **You decide:** the email service, the name check, Cambridge permission, the children's privacy legal check, and where to host it.
- **Covers:** ACC-2, QUAL-2, SAFE-5.

## How each phase runs

1. Write the detailed steps, and you approve them.
2. Build with tests first, one step at a time.
3. A separate QA runs every check and uses the app as a parent and as a child. Problems are fixed before moving on.
4. Tell you what was built, how to test it and anything that isn't perfect.
5. You test. Fixes come before the next phase.

Work is committed on this computer only. Nothing is pushed or deployed until you ask.
