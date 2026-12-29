# Learnosaur: version 1 requirements

| | |
|---|---|
| Version | 1.3 |
| Date | 2026-12-27 |
| Approved by owner | 1.3 on 2026-12-28 |

**Status of each requirement**

- **Confirmed**: the owner asked for it or approved it.
- **Decided by lead**: a detail of something the owner asked for and left to the lead. The owner can still change it.
- **Proposed**: a new suggestion. It needs the owner's yes before it's built. There are none right now.

## 1. Goal

Help parents anywhere in the world practise the Cambridge Primary syllabus with their child, Years 1–6, through games they make with AI.

Version 1 is deliberately simple: parents can make games, and nothing else. More activities and curricula come later, so the design must leave room for them.

## 2. Who it's for

| Person | What they need |
|---|---|
| **Parent** | Make a suitable game quickly, trust that it's correct, and know what their child has practised |
| **Child**, Years 1–6 | Get in easily, find their games, and enjoy playing them again and again |

## 3. Main journeys

**Parent makes and shares a game**

1. Signs in and picks a child and a subject.
2. Sees the learning objectives for that year and subject, and picks some or skips this step.
3. Writes a prompt, or uses **Suggest an idea** and edits it. Then sets the level and runs it.
4. Plays the finished game.
5. Shares it with one child or both, or changes it first.
6. Later, checks the child's progress against the learning objectives.

**Child plays**

1. Picks their avatar and enters their PIN.
2. Sees their dashboard with the games shared with them.
3. Plays, sees how they did, and can play again as often as they like.

## 4. What the app must do

### Accounts and children

| ID | Requirement | Status |
|---|---|---|
| ACC-1 | A parent can sign up and create a profile. | Confirmed |
| ACC-2 | Sign-up uses email and password. An email check and password reset are added before public launch, not now. | Confirmed |
| ACC-3 | A parent can add up to 2 children. | Confirmed |
| ACC-4 | Each child has a year (1–6) and a curriculum. Only Cambridge Primary is offered in version 1. | Confirmed |
| ACC-5 | Each child has a nickname and a dinosaur avatar. | Confirmed |
| ACC-6 | The parent sets a PIN for each child. | Confirmed |
| ACC-7 | The PIN is 4 digits, and the parent can reset it, which sends out anyone using the old one. After 5 wrong tries, entry pauses for 1 minute, for the whole family. | Confirmed |
| ACC-8 | Children can use the parent's device or their own. | Confirmed |
| ACC-9 | The parent signs in once on each device, and then the PINs work there. No child's name or avatar shows before a PIN or the password, on screen or in a reply from the server. | Confirmed |
| ACC-10 | Leaving the child's area for the parent's area needs the parent's password. | Confirmed |
| ACC-11 | The parent can change a child's year. Earlier games and results stay. | Confirmed |
| ACC-12 | The way in has two parts, **Parents** and **Children**. Children enter with only their PIN: it says who they are. | Confirmed |
| ACC-13 | After the parent signs out, nothing about the children shows or stays in the browser, and their PINs still work. After **Forget this device** they don't. | Confirmed |

### Making a game

| ID | Requirement | Status |
|---|---|---|
| MAKE-1 | The parent makes a game based on the child's year and a subject. | Confirmed |
| MAKE-2 | The parent can start from a syllabus topic or write their own prompt. | Confirmed |
| MAKE-3 | **Suggest an idea** writes a new, detailed idea each time: a story, what to practise, which mistakes to use as traps, and how it gets harder. The parent can edit it and then run it. | Confirmed |
| MAKE-4 | The parent sets the level: Easy, Medium or Advanced. | Confirmed |
| MAKE-5 | Every level stays within the child's year. Advanced is harder, not next year's work. | Confirmed |
| MAKE-6 | A parent's own prompt is matched to a syllabus objective for that year and subject. | Confirmed |
| MAKE-7 | If a prompt is off-topic or unsuitable for children, the app says why and suggests a close alternative. | Confirmed |
| MAKE-8 | AI picks the game type that fits the topic. The parent can change it. | Confirmed |
| MAKE-9 | While the game is being built, the parent sees what's happening. If it fails, they can try again without losing their prompt. | Confirmed |
| MAKE-10 | Before making a game, the parent can see the learning objectives for the child's year and subject, and pick from them. This is optional: they can go ahead without picking any. | Confirmed |
| MAKE-11 | Objectives are shown in plain words, grouped by topic, each with the child's progress beside it. | Confirmed |
| MAKE-12 | A parent can pick up to 3 objectives for one game. **Suggest an idea** uses the ones they picked. | Confirmed |
| MAKE-13 | If the parent picks none, the app links the game to the closest objective and shows which one. The parent can change it. | Confirmed |

### Games bank

Asked for by the owner on 2026-12-29, with room for the lead to work it out ([plan](plans/games-bank.md)). It comes after the feedback of that day.

| ID | Requirement | Status |
|---|---|---|
| BANK-1 | A page **Games bank** in the parent's area has ready-made games for Years 1 to 6. | Confirmed |
| BANK-2 | Those games are in the database and stay there. They come from files in this repo, so every server has the same ones. | Confirmed |
| BANK-3 | The page opens on the year of the child whose nest is open. The parent can choose any year, subject and level, or type a word, and turn pages. | Decided by lead |
| BANK-4 | What's good for that child now comes first: games of their year for goals they haven't practised yet, or are still practising. There and in the rest, the subjects take turns, so the first page shows all of them. | Decided by lead |
| BANK-5 | The parent can look inside a game and play it before taking it. | Decided by lead |
| BANK-6 | **Put in a nest** gives the family its own copy, which they can change, share and delete like any other game. It doesn't count towards the ten new games (COST-1). A game they have already says so. | Decided by lead |
| BANK-7 | A game goes in only if it passed every check and two of the team have read every question. One with a mistake can be taken out for everybody. Families who have a copy keep it. | Decided by lead |
| BANK-8 | Children never see the bank, only what their parent shares (SHARE-2). | Decided by lead |

### Checking and sharing

| ID | Requirement | Status |
|---|---|---|
| SHARE-1 | The parent can look through a game or play it, before sharing it and after. Children can't play in the parent's area. | Confirmed |
| SHARE-2 | A child can't see a game until the parent shares it. | Confirmed |
| SHARE-3 | The parent can share with either child or both: by dragging the game's egg into a nest, or with a button. | Confirmed |
| SHARE-4 | The parent can edit or delete a question, and rebuild, unshare or delete a game. | Confirmed |
| SHARE-5 | If the children are in different years, sharing with both shows a warning. | Confirmed |
| SHARE-6 | If a game is unshared while a child is playing, they can finish that round. | Confirmed |

### The child's area

| ID | Requirement | Status |
|---|---|---|
| CHILD-1 | A child enters with their PIN and sees their own dashboard. | Confirmed |
| CHILD-2 | A child can play a shared game as many times as they want. | Confirmed |
| CHILD-3 | The dashboard is one picture that fills the screen. It shows the next game to play large, and the others along a path, new ones first, with the subject and best result for each. A game finished with 3 stars lives on in the picture as a small dinosaur. | Confirmed |
| CHILD-4 | Stars reward learning, never time spent. | Confirmed |
| CHILD-5 | There is no chat, advert, outside link or contact with other families. | Confirmed |

### The games

| ID | Requirement | Status |
|---|---|---|
| GAME-1 | Games are for practice. They don't teach the topic first. | Confirmed |
| GAME-2 | AI writes the content for game types we have built and tested. It doesn't write game code. | Confirmed |
| GAME-3 | Version 1 has five game types: sort, match, put in order, spot the mistake, and a quick-fire challenge. | Confirmed |
| GAME-4 | Answers are checked before the parent sees the game. A game that fails the check is fixed or rebuilt. | Confirmed |
| GAME-5 | A wrong move gets a short, kind explanation of why. | Confirmed |
| GAME-6 | A game has 10 to 12 questions, which takes about 5 minutes. | Confirmed |
| GAME-7 | In Years 1–2, a child can play by listening. | Confirmed |
| GAME-8 | Playing again changes the order of the items. | Confirmed |

### Syllabus and progress

| ID | Requirement | Status |
|---|---|---|
| CURR-1 | Version 1 follows Cambridge Primary, using the latest edition. | Confirmed |
| CURR-2 | The syllabus is recorded exactly, so games can cover all of it. | Confirmed |
| CURR-3 | The app is designed to support more curricula later, such as the Malaysian one. | Confirmed |
| CURR-4 | There are five subjects, including Maths, Science and English. | Confirmed |
| CURR-5 | The other two subjects are Computing and Humanities. Both are dropped for now: "forget about computing now, I dont need it" and "drop the humanities subject as well" (owner, 2026-12-29). | Confirmed |
| CURR-9 | English means Cambridge Primary English (0058), for first-language speakers. English as a Second Language comes later. | Confirmed |
| CURR-6 | Every game is linked to at least one syllabus objective. | Confirmed |
| CURR-7 | The parent can check each child's progress by learning objective, on a syllabus map: what's practised, what's left and how they're doing. | Confirmed |
| CURR-10 | Every question in a game is linked to one objective, so progress is right even when a game covers several. | Confirmed |
| CURR-11 | Each objective shows one of three states: Not practised yet, Practising, or Doing well. Doing well means at least 8 of the last 10 answers were right, over 2 or more plays. | Confirmed |
| CURR-8 | Objectives a game can't practise, such as speaking, handwriting and experiments, are marked "do together". They're never shown as covered. | Confirmed |

## 5. Acceptance checks for the main rules

- **SHARE-2:** Given a game that isn't shared, when a child opens their dashboard or the game's direct address, then they can't see it.
- **CHILD-3:** Given a child with games, when they open their dashboard on a computer or a tablet on its side, then the next game with its **Play** and the first games on the path are all there without scrolling. The next game is a new one. Without a new one, it's the one with the fewest stars.
- **SHARE-3:** Given two children, when the parent shares with one, then only that child sees the game.
- **SHARE-3, dragging:** Given a game that waits for a nest, when the parent drags its egg into a child's nest, then that child has the game, and the parent can take it out again right there. Dropped anywhere else, it goes back and nothing changes. Dragged from one nest to the other, it moves. The button under each egg does the same without dragging.
- **SHARE-4:** Given a game with more than 6 questions, when the parent deletes one, then it's gone from the list and from every new round, and a child who's playing with it still gets all their stars.
- **GAME-6:** Given any game, when a child plays it, then they get at most 12 questions. If the game has more, each round picks its own 12, so the next one has others among them. After the parent changes or deletes a question, the next round knows it.
- **ACC-9:** Given any device where nobody has typed a PIN or a password, when anyone opens the app or asks the server, then no child's name, avatar or number of children appears.
- **ACC-13:** Given a parent who has signed out, when a child opens **Children** on that device and types their PIN, then their own page opens. If two children have the same PIN, they tap their name after typing it.
- **ACC-10:** Given a child is playing on the parent's device, when they try to open the parent area, then they're asked for the parent's password. It has to be typed or pasted, on every device: one that the browser fills in doesn't count, or it would let the child in (D-20).
- **MAKE-3:** Given a child, subject and level, when the parent taps **Suggest an idea**, then within about 15 seconds an idea that fits them appears in an editable box, also when AI is silent, and nothing is built until they run it. **Another idea** tells another story, the parent can go one back, and their own words are never lost. On a phone the page moves to the idea when it comes.
- **MAKE-10:** Given a parent who picks no objective, when they write a prompt and run it, then the game is built as normal.
- **MAKE-7:** Given an unsuitable prompt, when the parent runs it, then no game is built, and they see the reason and an alternative.
- **GAME-4:** Given AI content with a wrong answer, when the check runs, then the parent never sees that version.

## 6. Quality, safety and cost

| ID | Requirement | Status |
|---|---|---|
| QUAL-1 | It's a web app and an installable PWA. | Confirmed |
| QUAL-2 | It's designed for a global audience. | Confirmed |
| QUAL-3 | It works on phones, tablets and computers, with no cut-off or overlapping text. | Confirmed |
| QUAL-4 | It's in English only. | Confirmed |
| QUAL-5 | Playing needs an internet connection. Offline, the app shows a friendly message. | Confirmed |
| QUAL-6 | A game is ready in about a minute. | Confirmed |
| SAFE-1 | For each child we store only a nickname, year, curriculum, avatar, PIN and play results, also for each learning goal. What they practised stays when a game is deleted, and goes with the child or the account. No surname, birthday, photo or school. | Confirmed |
| SAFE-2 | PINs and passwords are stored hashed, never as readable text. | Confirmed |
| SAFE-3 | The parent gives consent at sign-up, and can delete a child or the whole account with all its data. | Confirmed |
| SAFE-4 | AI models receive only the year, subject, level and topic or prompt, never a child's name or results. | Confirmed |
| SAFE-5 | Children's privacy laws get a legal check before public launch, including COPPA (US) and GDPR (EU and UK). | Confirmed |
| COST-1 | Version 1 is free, with a limit of 10 new games per family per day: each one comes back 24 hours after it was made. Making a game again counts. Failed builds don't, but a family can ask at most 30 times in 24 hours, whatever comes of it. | Confirmed |

## 7. How we'll know version 1 works

- A new parent shares a first game within 5 minutes of signing up.
- A sample of games from every subject and year has no wrong answers.
- A child is playing within 3 taps of entering their PIN.

## 8. Not in version 1

- Other curricula, and years outside 1–6
- Activities other than games
- More than 2 children in a family
- English as a Second Language
- Payments
- App store apps, leaderboards, and accounts for teachers or schools

## 9. Open questions and risks

| # | Question or risk | Who settles it |
|---|---|---|
| 1 | Do the Computing and Humanities objectives suit practice games? If not, suggest a swap. | Checked while recording the syllabus |
| 2 | Where do we get the latest official syllabus, and may we use it in a commercial app? See [curriculum.md](curriculum.md). | Owner, with Cambridge if needed |
| 3 | Is the name Learnosaur free to use (domain, app stores, trademark)? Not checked. | Before launch or any branding work |
| 4 | Which AI model? The stack is chosen (D-9). | Tested during the build |

## 10. Words we use

| Word | Meaning |
|---|---|
| **Year** | School year 1–6. Cambridge calls these Stages 1–6. |
| **Subject** | For example, Maths |
| **Topic** | A group of related objectives, for example fractions |
| **Objective** | One thing the syllabus expects a child to learn |
| **Level** | Easy, Medium or Advanced, within the child's year |
| **Game type** | A way of playing that we built and tested, such as sort or match |
| **Game** | One game type filled with content for a topic, year and level |
| **Shared** | Visible to a particular child |

## 11. Changes

| Date | Version | Change |
|---|---|---|
| 2026-12-27 | 0.1 | First draft |
| 2026-12-27 | 1.0 | Owner approved every Proposed item and chose first-language English |
| 2026-12-27 | 1.1 | Owner added optional learning objectives before making a game, used later to check progress |
| 2026-12-27 | 1.2 | Owner said email isn't needed now, so the email check and password reset wait until before launch |
| 2026-12-28 | 1.3 | Owner decided when the ten games come back, and that making a game again counts (COST-1, D-26) |
| 2026-12-28 | 1.3 | Owner agreed to at most 30 tries in 24 hours (COST-1), and that progress stays when a game is deleted (SAFE-1), both in D-28 |
| 2026-12-29 | 1.4 | Owner's feedback: no child's name shows after signing out, and children type only a PIN (ACC-9, ACC-12, ACC-13, D-31). Added the Games bank (BANK-1, BANK-2). About 12 questions in a game (GAME-6), and a way to delete one (SHARE-4), both in D-32 |
| 2026-12-29 | 1.4 | Lead worked out the rest of the Games bank (BANK-3 to BANK-8), as the owner allowed |
