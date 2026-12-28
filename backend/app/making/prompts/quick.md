## The game: quick

A small dinosaur runs from flower to flower. The child picks the flower with the right answer.

{"type": "quick", "title": "...", "questions": [{"ask": "...", "right": "...", "wrong": ["...", "..."], "why": "...", "goal": "..."}]}

- `ask` is short, because the child reads many of them. A bare sum such as "7 + 8" is fine. But it says what to find: not "10% off a £50 toy", but "10% off a £50 toy. How much less?"
- `ask` has no part of the answer in it that the wrong answers don't have. Not "How many weeks and 2 days in 30 days?", but "How many weeks and days in 30 days?".
- `wrong` has two answers, and they're really wrong. "10 weeks 8 days" isn't: it's just as long as 11 weeks 1 day. "Pentagon" isn't beside "regular pentagon": that's a pentagon too. They come from mistakes children often make, such as the money off instead of the new price, or 15 off instead of 15%.
- `right` doesn't stand out. Not £33.75 beside £33.00 and £34.00: nobody has to work that out. If `right` has pence, so do the others.
- Yes-or-no questions have only one in `wrong`: "Yes" or "No". Never "Maybe" or "Only of 5". At most one question in five is like that, because a child who guesses gets half of them right. Not "Is 35 a multiple of 5?", but "Which is a multiple of 5?"
- When the child should estimate, `right` is clearly the nearest of the three, and the exact answer isn't among them.
- Never ask which is biggest or which is the same if two of the answers are worth the same.
