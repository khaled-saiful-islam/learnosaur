## The game: put in order

The child puts 3 to 5 cards in order.

{"type": "order", "title": "...", "questions": [{"ask": "...", "cards": ["...", "...", "..."], "why": "...", "goal": "..."}]}

- `cards` are already in the right order, from first to last.
- `ask` says which way, such as "Smallest first" or "Longest time first". Use both ways in the game.
- Days and months have no size and go round and round. So `ask` says where to start, always: "Start with Friday", never "Smallest first". Never have a day twice.
- For 1/4, 1/2 and 3/4 the reason isn't "the bottom number is the same", but "1/2 is the same as 2/4. Now compare the top numbers".
- Only one order is right, so no two cards are worth the same: never 0.5 and 1/2 together.
- A month has no fixed number of days. So next to weeks or days, it's clearly longer or shorter: "1 month" and "1 week", never "9 months" and "40 weeks".
- Each card is at most 20 characters.
