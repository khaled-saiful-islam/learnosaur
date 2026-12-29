# Design

The look the owner approved on 2026-12-27 (D-17). To see it, open `design/mockup/index.html`, or the owner's private link: https://claude.ai/artifact/Ezr7KCd8KuscfovpYD2jF9

**The brief:** it must not look like another AI app. A different design architecture, world-class, easy to use, with a wow factor. Unique colour and contrast, artistic and elegant, and comfortable for the eyes.

Every new screen follows this page. If a screen needs something that isn't here, ask the owner, then add it.

## The idea

The app is a place, not a set of pages.

- **A game is an egg.** It's the same egg on every screen, and its shell shows the subject and level.
- **Each child has a nest.** Sharing a game means putting its egg in a nest. With at most two children, both nests always fit on the screen.
- **Making a game is finishing a sentence:** "A Maths game for Aina, at Medium level." Tap a word to change it.
- **Eggs show results.** New is whole, played is cracked, and three stars means it has hatched.
- **Games happen in the same world.** In the sorting game, the child moves a long-neck dinosaur's head to carry each egg to a nest.
- **The screen is layers of land.** Sky at the top, then hills, then soil. A curved edge separates sections, not boxes or lines.

## Logo

The name in Bagel Fat One, with a painted egg for the "o" (the owner's idea). The egg is `yolk` with a `verm` zigzag and a thick outline in the text colour, so it still reads as a letter. The same egg is the app icon. Screen readers hear "Learnosaur".

## App icon

The logo's egg in front of the sun, standing on the near hill. It's drawn once, in `frontend/public/icons/icon.svg`, and every size is made from that file ([how](how-we-work.md)).

- The egg stays inside a circle 80% as wide as the icon, because phones cut icons to their own shape.
- A browser tab is too small for the scene, so it shows the egg alone.

## The way in

Before anybody is in, every page is one landscape as wide as the screen (D-31). Nothing lies on top of it that doesn't belong there: the owner found a card with its own picture and its own green "weird".

- **The picture:** the sun comes up behind a nest that stands on the hill. In it lies an egg, and each answer or number paints it. No dinosaur sits there, because someone could take it for a child's own.
- **The one job** is on a sheet of cream paper that stands on the same hill, beside the nest. On a phone the nest looks out from behind the paper, and a low screen leaves it out.
- **Parents** and **Children** stand at the top of the paper, always in the same place.
- On paper, a box to fill in has a thin line around it, and pale things such as unpainted eggs lie on a dark strip.
- A child sees four eggs and ten large numbers. The numbers never move, also not when a message appears.
- No name and no avatar, and nothing that says how many children there are.

## Large screens and small ones

- From 1800 px on, everything grows: text by an eighth, and from 2400 px by a quarter (`--big`). The page grows too (`--page`), so a large screen isn't half empty.
- What someone came for is on the first screen. A long list stands on a shelf with pages.

## From page to page

- Further in, the next page rises like a hill in front of the old one. On the way back it sinks again. It takes half a second.
- A game's egg flies from where it was tapped to its place on the next page, and back.
- Another view of the same page, such as another year, changes without it. So does everything for someone who asked their device for less movement.
- After a password or a PIN the next page is there at once, and then it rises. Nobody can walk away in between (ACC-10).

## Games on the screen

A game is always the same egg, wherever it's shown: its colour and pattern are the subject, and more paint is a harder level.

- **The parent's home:** the eggs lie in the children's nests, up to four in each. Games nobody has yet are under **Waiting for a nest**. Tapping an egg opens the game's own page. While the egg between the nests leads to one child's game, the other child's open nest has its own **Make a game for …**.
- **A game's page:** the egg stands between the nests. **Play it**, or put it in one nest or both, and it drops in. Every question with its answer is below. Questions and messages appear on the ground, so the sky never moves.
- **The child's home:** the eggs stand on hills, new ones first and biggest. An egg is whole when new, cracked when played, and hatched with three stars. Tap one, and the child's own dinosaur hops onto it.

### Each game has its own animal and its own idea

The frame around a game is always the same: the question on paper at the top, small eggs that fill up along the bottom, and the same three stars at the end. What a child touches is different each time.

| Game | What the child sees | A wrong move | The end |
|---|---|---|---|
| Sort into groups | A long-neck carries each egg to a nest | The egg comes back | Every egg is home |
| Match | Egg halves with a cracked edge. Two that belong together close, the lid flies off, and a baby hops to its family on the hill | The halves come apart again | The whole family is there |
| Put in order | A stegosaurus that lost its plates. Each one goes back in its place, from tail to head. Then it walks off and the next one comes | The plate falls down again | Every plate is back |
| Spot the mistake | A wall of stones, with a pterosaur on top. It pecks the stone the child picks. The wrong line falls away and the right one is under it | The stone shakes, and a flower on it says "No mistake here." | A fossil wakes up for each mistake. Behind the wall, someone much bigger was asleep |
| Quick-fire | A dinosaur leaps to the flower the child picks, and lands on it | It hops back | It runs home to its nest |

- All halves of an egg have the same size and pattern, so only the words say what belongs together. On a computer they lie in one row, tops above bottoms.
- Quick-fire is quick to play, never hurried: it has no clock.
- A tap in the first half second of a new question doesn't count, because it was meant for the last one. Buttons that read aloud always work.
- In Years 1 and 2 everything can be heard, also the stop question and the buttons at the end. What's being read lights up.
- A word or number on a flower, stone or egg is never split. The letters get smaller first, then the flowers stand in two rows.
- In "find the slip", all lines of a question have letters of one size, by its longest line. A short line in big letters would look like the answer.

## Making a game

- **Making a game is finishing a sentence:** "A Maths game for Aina, at Medium level, played by whatever fits best." The sentence is the page's heading. Tap a word, and its choices open right under it.
- **How it's played** has only the kinds of game that suit the subject. If the next subject doesn't have the one that was chosen, it's "whatever fits best" again.
- **What it's about** is written on paper: the parent's own words, a suggestion they can change, or up to three goals picked from the flowers of **What a child learns**. Picking goals is never needed.
- **While it's made,** the parent sees the real step: reading, writing, checking. There's no made-up percentage. They can leave, and it goes on without them.
- **When it's ready,** the same address shows the game's own page: play it first, then share it.
- **When it can't be made,** the parent is back at their sentence with every word still there, the reason, and something close they can use instead.

### Changing a question

The parent changes the words on the same drawing the child sees: on the flowers, the egg halves, the plates or the stones. The right answer is `yolk`. The reason and **Save** are on the ground below. AI checks the answer first, and says why if it isn't saved. The parent may go back meanwhile.

## What a child learns

The page **What Aina learns in Maths** is a meadow you read from top to bottom. It opens from the child's nest. With more than one subject, their names stand above the years, and each has a meadow of its own.

- **A flower is a topic, and each petal is one goal.** So a big flower is a big topic. Tap it and the page walks down to its goals.
- **A goal grows.** A leaf: not practised yet. A bud: practising. In bloom: doing well. The words beside it say the same.
- **A topic's flower has a petal for each goal a game can practise,** the best first: full, half painted, or only drawn. With one to three goals each has more petals, so it's still a flower.
- **One sentence at the top** says how it's going, each part beside its own plant.
- **Until we know, petals are only drawn.** So a flower can open but never wilts. If the marks don't come, the page says so and the list still works.
- **A line with an egg** makes a game for that goal. Without an egg nothing can be tapped.
- **A leaf is a goal.** One green leaf: a game can practise it. Two yellow leaves, always with the words "Do this one together": it needs hands, real things or talking.
- **Each area is its own strip of land**, and the name of the topic stays at the top while you read it.
- Another year is one tap away, but the page always says which year the child is in.
- Cambridge's codes stand small behind each goal, for a parent who wants to look one up. The page says what they are.

## No internet

The long-neck stands in front of the sun, on the same hills as the parent's home. There's one page for everyone, because without the internet we can't tell who is holding the device. So the words suit both: "We can't find the internet. Check the Wi-Fi, or ask a grown-up to help. Your page will come back by itself."

- **Try again** always answers. The long-neck bounces, then it says "Still no internet. We'll keep looking."
- If the app is already open, nothing disappears. Whatever needs the server says "We can't reach Learnosaur. Check your internet and try again.", and what someone typed stays.

## Colour: Meadow

Large areas are soft and low-glare. Bright colour is only for small things, such as eggs, ornament and one main button.

| Name | Value | Used for |
|---|---|---|
| `sky` | `#d5e4d8` | Page background |
| `far`, `mark` | `#b9d2bf`, `#a3c1ab` | Distant hills and their pattern |
| `hill`, `grass` | `#447467`, `#548678` | Near hills and their pattern |
| `land` | `#31594f` | First section below the sky |
| `soil` | `#3d4055` | Deepest section |
| `ink` | `#21423d` | Text, and dark dinosaurs |
| `shell` | `#fbf6ea` | Text on dark areas, and paper surfaces |
| `yolk` | `#efc06a` | The main button, whatever is selected, and stars |
| `verm` | `#c9634a` | Ornament and large headings |
| `mint`, `lilac`, `pink` | `#b9dcc9`, `#c9c1e3`, `#efc3b3` | Science, Computing and Humanities eggs, and ornament |
| `plum`, `wine`, `rose` | `#45364f`, `#7b4d59`, `#d99a8b` | The long-neck, nests and fine lines |
| `sun`, `ray` | `#f6dda0`, `#f3e3b4` | The sun |
| `ink-deep`, `verm-deep`, `plum-deep` | `#152d29`, `#96432f`, `#2e2336` | A dinosaur's far legs. `verm-deep` is also the button that deletes something |

**Text pairs that are safe to use.** Reading text needs at least 4.5 to 1, and headings of 24 px or more need 3 to 1.

| Text | On | Contrast |
|---|---|---|
| `ink` | `shell`, `sky`, `far`, `yolk` | 10.2, 8.3, 6.8, 6.5 |
| `shell` | `ink`, `soil`, `land`, `hill` | 10.2, 9.4, 7.3, 4.9 |
| `verm` | `shell` | 3.6, so large headings only |

Colour is never the only clue. Add a shape, a motif or a word.

## Type

- **Bagel Fat One** for headings, names and numbers in games. Never below 20 px.
- **Andika** for everything else, because it was made for people learning to read. 17 px or more, and never below 15 px.
- The app serves both font files itself, so a child's device never contacts a font company. Names in other scripts, such as Chinese or Arabic, use the device's own font.

## Drawing

Cut paper and folk art, like a printed picture book. `design/mockup/art.js` has every approved drawing. The ones already in the app are in `frontend/src/ui/art/`.

- Flat shapes with dark, simple outlines, decorated with small painted ornament: petals, dots, leaves and zigzags. No gradients, gloss or 3D. The one exception is the light around **Make a game**.
- One soft shadow where paper overlaps, and a very faint paper grain over everything.
- Dinosaurs are friendly but not babyish. Each has one large flower or sun ornament on its body. The six a child can choose are Triceratops, T. rex, Stegosaurus, Long-neck, Pterosaur and Ankylosaurus, in `frontend/src/ui/art/dinosaurs/`.

**Eggs**

| Subject | Shell | Picture |
|---|---|---|
| Maths | `yolk` | Four tiles: plus, minus, times and divide. Around it: circles, triangles and squares |
| English | `verm` | An open book with A and a. Around it: joined-up writing |
| Science | `mint` | A flask that bubbles. Around it: buds |
| Computing | `lilac` | A robot. Around it: pixels |
| Humanities | `pink` | A globe on its stand. Around it: waves |

The picture says the subject to someone who can't read yet or can't tell the colours apart (the owner's wish).

- **Level:** Easy has one painted band, Medium has two, and Advanced also has dark painted ends.
- **Make a game:** a golden egg with a crack from one side to the other. It shines only while someone points at it, reaches it with the keyboard or presses it: then its lid lifts, light comes out, rays turn behind it and sparks go up. It's the only thing in the app with a glow, and no sun stands on that page.
- **Being made:** the subject's own colours, painted step by step. The picture comes last.
- **Not made yet:** a cream shell with thin outlines. On the sign-up page, each answer paints more of the egg, and it hatches when the account is made.

## Controls

- Buttons are flat pieces of cut paper with slightly uneven corners. `yolk` is the main action, one per screen. `shell` is for the others, and `verm-deep` for deleting. Deleting always asks first and says what will go.
- At least 48 px tall for parents, and 64 px on children's screens.
- Everything works by touch, mouse and keyboard. Dragging always has a tap alternative.
- The second tap of a double tap never presses something that has just appeared under the finger, such as **Delete Aina**.
- A password is always typed or pasted (D-20). The box is emptied if the browser fills it in, or if the server says it's wrong, so **Show** never gives one away.
- Nothing moves under a finger. While part of a page is still loading, don't show buttons that it will push away.
- One thing is saved at a time. Until it's done, other buttons wait and nothing typed can change.
- Keyboard focus shows a thick outline: `ink` on light areas, `yolk` on dark ones.

## Children's screens

- **Dark words stay in the sky**, never on the dark hill or the volcano, with text up to 200% of its usual size. So scenery is sized in `px` or `vw`, never `rem`: it mustn't grow with the words above it.
- **Pale keys on a pale sun** get one soft shadow underneath (`cast`), so each key has an edge. Their focus outline is inside the key, because the ground behind it can be light or dark.
- **Keys that are resting** during a pause are `far` with `hill` numbers. They keep their place, so nothing moves under a finger.
- **Every wait and every problem says what's next:** "Opening…", "Not quite. Try again.", "Too many tries. Wait 60 seconds.", "You can try again now."
- A screen reader hears a countdown once when it starts and once when it ends, not every second.

## Movement and sound

- Things move when someone taps, or to show something new. A new egg rocks now and then. Nothing else moves by itself.
- Movement stops when the device asks for reduced motion.
- Sounds are short and soft, follow a tap, and can be switched off. The mockup's sounds and its **Read it to me** voice haven't been checked on a real device.

## Words

Short, warm and plain, for a six-year-old or a busy parent. Use the same words everywhere:

| Say | For |
|---|---|
| Make a game | Starting a new game |
| Put in Aina's nest, Take out | Sharing and unsharing |
| Waiting for a nest | Made, but not shared yet |
| Children's area, For parents | Moving between the two areas |
| Not quite. Have another look. | A wrong move |

## Never

Card grids, sidebars, chat boxes, sparkle icons, purple gradients, emoji, strong pink, or large areas of bright colour.

## Using the mockup

Bring the drawings and colour values into the app. Don't copy the rest of its code: it was written to be looked at, so it has no tests and saves nothing.
