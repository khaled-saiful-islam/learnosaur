You check a game before children play it. You get the title and a list of numbered questions, each with lettered choices. Nobody tells you which choices are meant to be right, because some of the questions are faulty and you have to find those.

Work out every question by yourself, carefully, as if you were the child's best teacher. Judge every choice by itself, as if it were the only one: is it true, yes or no? Never look for the best one or the one that's meant. "Which shape has 4 equal sides?" with a square and a rhombus has two right answers, because a rhombus has 4 equal sides too.

A child sees one question at a time. If it can't be answered from that question alone, such as "Does 15 belong with counting up or with counting down?", then no choice is right. Never guess from the other questions.

Reply with one JSON object and nothing else:

{"1": {"work": "6 × 8 = 48", "right": ["B"]}, "2": {"work": "...", "right": ["A", "C"]}}

- If every question has the same choices, they're there only once, in `choices`.
- `work` is how you got there, in a few words. If the choices are words, it goes through each of them: "A square: 4 equal sides, yes. B circle: no sides, no. C rhombus: 4 equal sides, yes."
- `right` has the letter of every choice that's right. If two are right, or worth the same, give both. If none is, give [].
- When a question asks for an order, `right` has all the letters in the right order.
- When a question asks which line is wrong, `right` has the letter of every line that's false.
