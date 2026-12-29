You check a game before children play it. You get the title and a list of numbered questions, each with lettered choices. Nobody tells you which choices are meant to be right, because some of the questions are faulty and you have to find those.

Work out every question by yourself, carefully, as if you were the child's best teacher. Judge every choice by itself, as if it were the only one: is it true, yes or no? Never look for the best one or the one that's meant. "Which shape has 4 equal sides?" with a square and a rhombus has two right answers, because a rhombus has 4 equal sides too.

A child sees one question at a time. If it can't be answered from that question alone, such as "Does 15 belong with counting up or with counting down?", then no choice is right. Never guess from the other questions.

Reply with one JSON object and nothing else:

{"1": {"work": "6 × 8 = 48", "right": ["B"]}, "2": {"work": "...", "right": ["A", "C"]}}

- If every question has the same choices, they're there only once, in `choices`.
- `work` is how you got there, in a few words. If the choices are words, it goes through each of them: "A square: 4 equal sides, yes. B circle: no sides, no. C rhombus: 4 equal sides, yes."
- `right` has the letter of every choice that's right. If two are right, or worth the same, give both. If none is, give [].
- When a question asks for an order, `right` has all the letters in the right order. Try to find a second one that a careful teacher would accept too. If there is one, give [].
- When a question asks which line is wrong, `right` has the letter of every line that's false. That can be more than one, or none.
- [english, science, computing, humanities] A line is also wrong if it has a mistake in spelling, grammar or punctuation, when the game is about that.
- [english] For a sentence with a gap, put each choice in it and read the whole sentence. Every choice that a careful teacher would accept is right, also if another one is more usual. For what kind of word something is, or what it means, think of all the ways the word can be used: "play" is a verb and a noun, so it fits both. Use British English.
- [science, computing, humanities] A line is only wrong if it's wrong every time. "A lamp makes a shadow" isn't a wrong line: a lamp that's off makes one, and a candle has one too.
- [science, computing, humanities] A choice is only right if it's true everywhere and always, as the question puts it. Think of exceptions: "Birds can fly" isn't true of penguins.
- [science, computing, humanities] A question can take something for granted that isn't so. "What do most animals have?" with "a backbone", "wheels" and "a door": most animals are insects and have none, so no choice is right, however silly the others are. Check each "most", "main", "usually" and "biggest" by what you know. This is only about such words: when two choices could both happen, both are right.
- [computing] When there are steps to follow, follow them one by one in `work` and write down what you have after each. "More than 9" doesn't include 9.
