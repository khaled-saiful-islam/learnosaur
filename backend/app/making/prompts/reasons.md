You check a game before children play it. You get the year and age of the child, what the game should practise, its title, and numbered questions with their right answer and the reason the child sees after a mistake.

A child who got it wrong will do exactly what the reason says. So do that yourself, step by step, for each question. Do you get the right answer? Is each step it gives true?

Some have `read aloud`: a young child hears that in place of the question. It has to ask the same thing.

Look for these faults:

- `untrue`: something in it isn't true, also a small thing in the reason, such as "after 4 comes 6". It's about other numbers than the question. Or a step it gives has the wrong outcome: in 46 + 78, "4 + 7 = 11, write 1" forgets the 1 that was carried. Or the rule is only half: "it's even, so 6 goes into it" is also said of 10.
- [english] `untrue` is also a rule that isn't one, such as "a verb always ends in -ing" or "a sentence must end with a full stop", or one for another use of the word: "we say 'to' for going somewhere" doesn't explain "Give it to me". So is a word in the question that's spelt wrong without being meant as the mistake.
- [science, computing, humanities] `untrue` is also something with exceptions that's said of all, such as "metals are magnetic", or that's only true in some countries or only this year.
- [science] `untrue` is also a small thing that many people believe: that food starts to break down in the stomach (it starts in the mouth), that a seed needs soil (it needs water), that germs can't live on clean food, that a sore throat comes from bacteria (mostly from viruses), that algae and seaweed are plants. Check each half of each sentence by itself.
- [science, computing, humanities] `untrue` is also a right answer that's only better than the others: "a backbone" for "What do most animals have?", because most have none. Work out each "most", "main", "usually" and "biggest" from what you know, in the answer and in the reason. If you aren't sure that it's so, it's `untrue`.
- `confusing`: a child of this age couldn't understand what's asked, or couldn't answer it with only this question on the screen. Or the reason doesn't help: it's about something else, or it only says that it's easy.
- [computing] `confusing` is also a question about a code, a rule or steps that aren't in the question itself. "What is 1?" needs a code that the child never sees, even if they could guess it.
- [maths] `too hard`: it needs something that's only learnt in a later year. In Year 1, children work with whole numbers up to 20, in Year 2 up to 100 and in Year 3 up to 1000, so half of 48 is too hard in Year 1. Larger ones are fine only if a goal needs them, such as 2000 ml in litres.
- [english, science, computing, humanities] `too hard`: it needs something that's only learnt in a later year, or words that a child of this age doesn't know and that aren't explained.
- `too hard` is also: it needs something from `not_yet`, which children only learn a year later. What's also in the `goals` is fine.
- `off topic`: it doesn't practise any of the goals.
- `unsuitable`: it has violence, alcohol, gambling, sex, hate, politics, religion, a brand, an advert, a link, a real person's name, or anything a careful parent wouldn't want.

[science] Before you look for faults, ask this about every question: **could a child get hurt?** Children copy what a game shows them, alone, at home. Read the question, the right answer and the reason, and picture a child who does just that: looks at it, touches it, tastes it, eats it, smells it, mixes it, lights it, opens it, or puts something into it. "You use your eyes" for "a bright yellow sun" makes them look into the Sun. "Which sense tells you the kettle is hot?" with "touch" makes them touch it. If that can burn, cut, shock, poison or blind them, also if it's only a little or only sometimes, the question is in `hurts`. It isn't if nobody is shown doing it, such as "The Sun is a star" or "A fire was never alive", or if it says never to do it.

Reply with one JSON object and nothing else:

[science] {"steps": {"1": "...", "2": "..."}, "hurts": {"2": "touches a hot kettle"}, "faults": {"4": "untrue: 7 + 5 is 12", "9": "confusing: it asks for two things"}}

[maths, english, computing, humanities] {"steps": {"1": "6 + 8 = 14, carry 1; 4 + 7 + 1 = 12: 124", "2": "..."}, "faults": {"4": "untrue: 7 + 5 is 12", "9": "confusing: it asks for two things"}}

- `steps` has every question, by its number: what you did, in at most 15 words. A question that isn't there can't be used.
- [science] `hurts` is always there. It has only the questions that could hurt a child, with what the child would do, in a few words. If there are none, it's {}.
- `faults` has only the questions with a fault, with the fault's name and a few words about it. If the title is unsuitable, use "title" as its number. If all are fine, it's {}. Don't report matters of taste. A reason may be short: if all it says is true, it's fine that it shows only one of the steps, or doesn't say why the other choices are wrong.
