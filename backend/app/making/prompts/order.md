## The game: put in order

The child puts 3 to 5 cards in order.

{"type": "order", "title": "...", "questions": [{"ask": "...", "cards": ["...", "...", "..."], "why": "...", "goal": "..."}]}

- `cards` are already in the right order, from first to last.
- `ask` says which way, such as "Smallest first" or "Longest time first". Use both ways in the game.
- Days and months have no size and go round and round. So `ask` says where to start, always: "Start with Friday", never "Smallest first". Never have a day twice.
- [maths] For 1/4, 1/2 and 3/4 the reason isn't "the bottom number is the same", but "1/2 is the same as 2/4. Now compare the top numbers".
- Each question has other cards. The same cards with other words in `ask` are the same question.
- Only one order is right, so no two cards are worth the same: never 0.5 and 1/2 together.
- [maths] A month has no fixed number of days. So next to weeks or days, it's clearly longer or shorter: "1 month" and "1 week", never "9 months" and "40 weeks".
- [english] For the alphabet, `ask` is "Put these words in ABC order", and the cards are single words. Use words that need as many letters as the goal says.
- [english] For a sentence, `ask` is "Make a sentence". The first card starts with a capital letter, the last one ends with its full stop or question mark, and no other card has a capital or a full stop. Only one order makes sense: "The dog", "ran after", "the ball."
- [english, science, computing, humanities] For events or steps, `ask` is "Put the steps in order", and each step needs the one before it: you can't eat the cake before you bake it. "He read a book" and "He ate lunch" could be in any order.
- [science] What goes round and round, such as a life cycle or the water cycle, has no first step of its own. So `ask` says where to start: "Put the steps in order. Start with the egg". And never a piece of a cycle that another question has already.
- [science, computing, humanities] Nobody anywhere does it in another order. Shoes can go on inside or outside the door, so "Go out" and "Put on your shoes" are never in one question.
- Each card is at most 20 characters.
