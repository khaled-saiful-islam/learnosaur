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
- **Parents** and **Children** stand at the top of the paper, always in the same place. Every paper is as tall as the one with the numbers, so nothing jumps from one to the other. Only **Create your account** is taller.
- Where no parent has signed in yet, the children's side shows three small eggs, each painted a bit more: your parent signs in, you type your PIN, you play.
- On paper, a box to fill in has a thin line around it, and pale things such as unpainted eggs lie on a dark strip.
- A child sees four eggs and ten large numbers. The numbers never move, also not when a message appears.
- No name and no avatar, and nothing that says how many children there are.

## Large screens and small ones

- From 1800 px on, everything grows: text by an eighth, and from 2400 px by a quarter (`--big`). The page grows too (`--page`), so a large screen isn't half empty.
- What someone came for is on the first screen. A long list stands on a shelf with pages, or along a path with an arrow.

## From page to page

- Further in, the next page rises like a hill in front of the old one. On the way back it sinks again. It takes half a second.
- A game's egg flies from where it was tapped to its place on the next page, and back.
- From **Parents** to **Children** and back, the page stands still. The old words fade, the new ones come from their side, and the dark mark slides along. Not one other pixel moves: the owner saw it flicker. **Create your account** needs a taller paper, and so does very large text. Then the paper grows or shrinks in a third of a second, and the nest and hills glide along.
- Another view of the same page, such as another year, changes without it. So does everything for someone who asked their device for less movement.
- After a password or a PIN the next page is there at once, and then it rises. Nobody can walk away in between (ACC-10).

## Games on the screen

A game is always the same egg, wherever it's shown: its colour and pattern are the subject, and more paint is a harder level.

- **The parent's home:** the eggs lie in the children's nests, up to four in each. Games nobody has yet are under **Waiting for a nest**. Tapping an egg opens the game's own page. While the egg between the nests leads to one child's game, the other child's open nest has its own **Make a game for …**.
  - **The first screen** of a computer, from 1440 x 900, shows both nests, **Make a game** and the whole shelf of waiting games. So the title stands beside the logo there, and the sizes of the nests follow the height of the screen too.
  - **A shelf** is a strip of woven straw with one page of eggs, the newest first. How many fit follows from the shelf's own width: one row on a wide screen, two rows on a phone, and never half an egg. **Newer** and **Older** stand at its ends with "7 to 12 of 23" between them, and a swipe does the same. Every page is equally high, so nothing below it moves. Coming back from a game opens the same page.
  - **Dragging:** a mouse moves 6 px, and a finger holds for 300 ms first, so scrolling and swiping still work. The egg's place stays as a dashed outline. The nests lift, the dinosaurs look up, the signs say **Put in Aina's nest**, and a dashed egg between them says **Put in both nests**. On a phone the nests stand close together, so the nearest one counts. If a nest isn't on the screen, small nests come to the bottom of it. Eggs that lie in a nest can be dragged too: to the other nest, between them for both, or back to the shelf. Then the game moves: it leaves the nest it came from, as it would with a real egg.
  - **Without dragging:** the button under each egg, **Put in a nest** or **Move**, has the same choices. Both come from one list in the code (`shelf/choices.tsx`).
  - **Back** from a game returns to the same spot on the page, so a parent can go through a long shelf one by one. If the page has something to say, such as "Meadow sprint is deleted.", that's always in sight.
  - **Afterwards** the page says what happened, with the way back beside it: **Take it out again** or **Put it back**. That's why taking a game out here doesn't ask first, as it does on the game's page. The message goes by itself, or as soon as another egg is lifted or a menu opens.
  - **The open child** has their shelf first. **Change details**, **New PIN** and **Delete** come after it, with only an outline.
- **A game's page:** the egg stands between the nests. **Play it**, or put it in one nest or both, and it drops in. Every question with its answer is below, each on its own dark paper with **Change it** and **Delete** at the bottom: three side by side, two or one, as they fit. Deleting asks right there, and then the next question has the place and the news. Questions and messages appear on the ground, so the sky never moves.
- **The child's home** is their own valley, one picture that fills the screen. **Play** is on the first screen of every phone, also a short one. There the picture is smaller, and the stars stand beside the hello, as numbers. An egg is whole when new, cracked when played, and hatched with three stars.
  - The next game lies in the nest beside the child's own dinosaur. A sign on two posts has its name, why it's next, and **Play**. That's a new game first, else the one with the fewest stars.
  - The other eggs stand on stones along a path, up to six side by side, four at a time on a phone. A round arrow at the end leads to the next ones.
  - Each game with three stars also lives on the far hill as a small dinosaur. There's room for eight, and the number beside the stars counts them all.
  - Tap an egg, and the child's own dinosaur hops onto it. Point at one, and the dinosaur looks at it.
  - With one game there's no path. Without games the nest is empty, and the sign says a parent can make one.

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

## The Games bank

Ready-made games for every year. A parent with two minutes finds one here, looks inside and takes it.

- **The way in** is a quiet outline with three small eggs, beside **Waiting for a nest**. It's bigger and on paper when no game is waiting, because then it's the best next thing after **Make a game**. A family without any game gets **Or start with a ready-made game**.
- **The years are a hillside.** The child's own dinosaur stands on it six times and grows from Year 1 to Year 6, each with a sign below. The chosen one has its colours, and the others are cut from the green of the hill until someone points at one. On a wide screen the title stands in the sky over the small ones. With very large text on a phone there are only the signs, in two rows.
- **It opens** on the year of the child whose nest was open. Another child is one tap, and that's their year too. If the year isn't the child's own, the shelf says so: "Aina is in Year 3."
- **Subject and level** are off at first, and a second tap takes them off again. Each has its egg beside it, so they also say how to read the eggs on the shelf. A word is looked for as soon as they stop typing. The address remembers all of it, so Back and a link lead to the same shelf.
- **Good for Aina now** is a shelf of its own and comes first. Then comes the rest of the year. If either would have fewer than four games, there's one shelf, **Year 3 games**, with the good ones first and a line that says how many those are. One shelf on a high screen has two rows.
- **The order** is the server's. Under each egg stand its topic and level, because the year is known.
- **One kind of next:** the page asks for all games of a year at once, about twenty. So there's only the shelf's own arrow. Here they say **Previous** and **Next**, because these games aren't in the order of their age.
- **While it looks,** the last games stay where they are and get paler, under their own name. Nothing jumps.
- **Taking a game** works as on the home page: the button, dragging, the question about years, the news and the way back. **Keep it for later** takes it without a nest. The page stays open, so they can take another one. **Take it out again** takes the game out of the nest, but never deletes it.
- **You have this one** stands in the place of the button, and leads to the family's own game. From there it can go into the other nest too. The button on that page then says **Back to the Games bank**.
- **A ready-made game's page** is like that of their own games, with every question and answer, but nothing can be changed there. After taking it, **Open your own** is one tap away.
- **Nothing found:** an empty nest, **Show every Year 3 game**, and **Make a game about "unicorn"** with that word already in it.

## Making a game

- **Making a game is finishing a sentence:** "A Maths game for Aina, at Medium level, played by whatever fits best." The sentence is the page's heading. Tap a word, and its choices open right under it.
- **How it's played** has only the kinds of game that suit the subject. If the next subject doesn't have the one that was chosen, it's "whatever fits best" again.
- **What it's about** is written on paper: the parent's own words, an idea of ours they can change, or up to three goals picked from the topics of **What a child learns**. Picking goals is never needed. The paper is always as high as its words.
- **While we think of an idea,** an egg on that paper gets its paint, coat by coat. The rest of the page stays free, and whoever changes something doesn't get the late idea. Then there's **Another idea**, **The one before**, and **Put my own words back** if they had any.
- **While it's made,** the parent sees the real step: reading, writing, checking. There's no made-up percentage. They can leave, and it goes on without them.
- **When it's ready,** the same address shows the game's own page: play it first, then share it.
- **When it can't be made,** the parent is back at their sentence with every word still there, the reason, and something close they can use instead.

### Changing a question

The parent changes the words on the same drawing the child sees: on the flowers, the egg halves, the plates or the stones. The right answer is `yolk`. The reason and **Save** are on the ground below. AI checks the answer first, and says why if it isn't saved. The parent may go back meanwhile. **Delete this question** is there too, below **Save**.

## What a child learns

The page **What Aina learns in Maths** opens from the child's nest. It's a list of topics with one of them open, so a parent never reads a whole year at once.

- **On a computer,** the topics are on the left and the open one is a sheet of paper on the right. Its row in the list is a piece of the same paper. With ten topics, all of the list and all six goals of Practise next are on the first screen of a large computer. On a smaller one the last row or a few are below it, and so are the last goals: at least the first three are there. Only the page scrolls, never a part of it. Whichever is shorter, the list or the open topic, stays in sight while the other goes by, if it fits on the screen. What's longer than the screen is never held, or its end would be out of reach.
- **On a phone or tablet,** there's only the list. A tap opens a topic in its place, one at a time. Its name stays under the finger, and then at the top while its goals go by.
- **Practise next is the first row, and it's open first,** also on a phone, wherever a game can be made. It has two parts, and a part with nothing in it isn't there:
  - **What's hardest so far:** up to three goals from any topic, the smallest part right at the top. A goal is only there if fewer than 8 of 10 answers were right, and at least two were wrong, because one can be a slip.
  - **New to try:** goals a game can practise and the child never did: three on a phone, and on a computer as many as make six with the hard ones, so the sheet is full. They're in the order of the list, from the topic practised last when the page opened, and around to the start. So a goal someone is reading stays while it's new. A new child sees only these.
- **Each goal there says its topic, and has its button.** Nothing says that something is bad, late or missing. In another year the row isn't there, because no game can be made.
- **With everything practised and nothing hard,** the row isn't there either. The topic the child practised last is open on a computer. On a phone: none.
- **When the parent comes back to the page,** the row and its goals are as new as the marks. The topic they had open stays open, and the line they were reading stays where it was.
- **Back from Make a game leads to the goal they chose,** in the same place of the list, in sight and in focus. If it's neither hard nor new any more, its own topic opens.
- **A row says what's left too:** "1 doing well, 4 not yet".
- **The top is a short strip of the meadow:** whose page it is, the subject and the year, and one line that says how it's going with all of it.
- **A flower is a topic, with a petal for each goal a game can practise,** the best first: full, half painted, or only drawn. With one to three goals each has more petals, so it's still a flower.
- **A goal grows.** A leaf: not practised yet. A bud: practising. In bloom: doing well. The words beside it say the same, and how many were right.
- **Until we know, petals are only drawn.** So a flower can open but never wilts. If the marks don't come, the page says so and the list still works.
- **Each goal has its own button, Make a game.** It's calm, because there are many. Only the one under the mouse is `yolk`.
- **What a game can't help with** comes last, once, below "Do these together", with two yellow leaves.
- **Another year** is one tap away. It has no buttons, and one sentence says why: games are always for the child's own year.
- **A short topic leaves room on the sheet,** and its flower grows there. It never takes room from words.
- **A number stays with its fraction or its unit** on one line, such as 1 1/4 or 1 h 30 min.
- Cambridge's codes stand small behind each goal, for a parent who wants to look one up. What they are, and what Cambridge wants us to say, stands once at the very bottom.

**Picking what a game practises** is the same page, with a box to tick where the button was. **Practise next** has both its parts there too. On a phone everything is closed at first, **Practise next** too: a few goals alone would look like the whole choice. The list says how many are picked in each topic.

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
| `lagoon`, `lilac`, `pink` | `#7fb9c4`, `#c9c1e3`, `#efc3b3` | Science, Computing and Humanities eggs. `lilac` and `pink` are ornament too |
| `mint` | `#b9dcc9` | Ornament. Never something that stands on the hills: it has almost their colour, and a Science egg vanished there |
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
| Science | `lagoon` | A flask that bubbles. Around it: buds |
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

- Things move when someone taps, or to show something new. A new egg rocks now and then, and the small dinosaurs in a child's valley hop once when it opens. Nothing else moves by itself.
- Movement stops when the device asks for reduced motion.
- Sounds are short and soft, follow a tap, and can be switched off. The mockup's sounds and its **Read it to me** voice haven't been checked on a real device.

## Words

Short, warm and plain, for a six-year-old or a busy parent. Use the same words everywhere:

| Say | For |
|---|---|
| Make a game | Starting a new game |
| Put in Aina's nest, Take out | Sharing and unsharing |
| Put in a nest, Move | The button under an egg on a shelf |
| Newer, Older | The other pages of a shelf |
| Previous, Next | The same in the Games bank |
| Games bank, ready-made games | The games that are there for everybody |
| You have this one | A game from the bank that they've taken |
| Keep it for later | Taking a game without putting it in a nest |
| Waiting for a nest | Made, but not shared yet |
| Children's area, For parents | Moving between the two areas |
| Not quite. Have another look. | A wrong move |

## Never

Card grids, sidebars, chat boxes, sparkle icons, purple gradients, emoji, strong pink, or large areas of bright colour.

## Using the mockup

Bring the drawings and colour values into the app. Don't copy the rest of its code: it was written to be looked at, so it has no tests and saves nothing.
