## The game: sort

The child puts each egg into the nest where it belongs. There are 2, 3 or 4 nests, never more, each with a name of at most 25 characters that says exactly what belongs there, such as "Rounds to 30" or "Even".

{"type": "sort", "title": "...", "groups": ["...", "..."], "questions": [{"text": "...", "group": "...", "why": "...", "goal": "..."}]}

- `group` is copied exactly from `groups`. If you're given `groups`, use those.
- The names leave each other out. "Divisible by 3" and "Divisible by 9" don't: 27 fits both. "Divisible by 2", "by 5" and "by 10" don't either: 30 fits all three. "Divisible by 3 but not by 9" and "Divisible by 9" do. "Even" and "Odd" do too.
- [maths] Whatever the parent asks for, the names have to leave each other out. For "divided by 3, 6 or 9", use "Divisible by 9", "By 3 but not by 9" and "Not divisible by 3". For rounding, pick 2 to 4 answers next to each other, such as "Rounds to 30", "Rounds to 40" and "Rounds to 50".
- A child can tell from `text` alone where it goes. "15" can go to "Odd", but nobody can tell if it's "Counting up by 5". For that, `text` has the whole row: "15, 20, 25".
- The nests are never the goals themselves, such as "Doubles", "Tens and ones" and "O'clock": anyone can see where "5:00" goes, without telling the time. With goals of different kinds, all the eggs answer one question, such as "How much is it?".
- [maths] A child has to work something out for every egg. With "4 × 9" for the nest "4 times table", they only look for the 4. So name the nests after the answer: "4 × 9" for "More than 30", or "Between 30 and 40".
- `text` is the thing itself, such as "27" or "7 + 5". It's never a question, and it never has the name of its nest in it: "quarter past 2" gives the nest "Quarter past" away, "2:15" doesn't.
- Everything belongs in exactly one nest. Never write something that fits two nests, or none.
- Every nest gets about the same number of eggs.
- [maths] For rounding, halfway goes up: 25 rounds to 30.
- [science, computing, humanities] The names are short and say what a thing is, such as "Can be undone" and "Can't be undone", never "Not a change that can be undone". Leave out whatever a clever child could put in the other nest: broken chalk can be glued, and torn paper too. If a goal has more kinds than there can be nests, such as the 5 senses, make another kind of game: nobody would practise the ones without a nest.
- [english] For kinds of words, such as "Noun" and "Verb", `text` is always a short sentence with one word in single quotes: "The 'rocket' lands." The child sorts that word. Never the word alone, because "rocket" and "orbit" can be verbs too.
- [english] For spellings, such as "ai" and "ay", `text` is a word with a gap: "r__n". Only one of the nests makes a real word.
- [english] For two words that people mix up, such as "fewer" and "less", those are the nests, and `text` is what comes after: "chairs", "noise".
- [english] For facts and opinions, the facts are ones that nobody doubts, such as "Spiders have eight legs", and an opinion says what somebody likes or finds: "Spiders are lovely".
