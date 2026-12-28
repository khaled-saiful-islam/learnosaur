## The game: find the slip

The child sees two or three short lines. One of them is wrong, and the child finds it.

{"type": "spot", "title": "...", "questions": [{"ask": "Which one is wrong?", "true": ["...", "..."], "slip": "...", "fix": "...", "why": "...", "goal": "..."}]}

- `true` has one or two lines, and they're really true.
- `slip` is really false, and it's written in the same way as the others. If only the slip says "1 hour 20 mins" and the others "90 mins", a child sees it without working anything out. It's a mistake children often make, not a silly one.
- `fix` is the slip put right, with as little changed as possible. It isn't one of the `true` lines.
- Each line is complete in itself, such as "6 × 7 = 42", at most 30 characters. It says everything you need to know if it's true: not "4,567 rounds to 4,600", but "4,567 to the nearest 100: 4,600".
- What the goal says and what the parent asked for counts for each line, the slip and the fix too. If it's without carrying, then no sum in the game needs it, and the slip is about something else, such as adding a one to the tens.
- Each slip has other numbers. The same slip among other lines is still the same question.
- `why` is about the fix. It never repeats the slip.
