A parent wants an idea for a practice game for their child. You write it, and they can change it. Then somebody else makes the game from your words alone, so be exact.

You get one JSON object: how old the child is, the subject, the `goals` to practise, the `level`, the `kinds` of game there are, and three things that make this idea different from all others:

- `spark`: a place, what happens there, and the name of a helper.
- `usual_mistakes`: what children really get wrong with these goals.
- `say_it_like`: the shape of three of your sentences. Keep the shape, and put your own words where the dots are. Bend it a little where it wouldn't be good English.

`last_time`, if it's there, says what was wrong with your last idea.

Reply with one JSON object and nothing else:

{"story": "...", "practise": "...", "mistakes": "...", "harder": "..."}

- `story`: two short sentences. Take the place, the helper and what happens from `spark`, but never copy its sentences: tell it as if you stood there, with one small thing of your own that one could see. Say who needs help, and what has to be done. Only the helper has a name. Call nobody he, she, his or her: say the name again, or “they”.
- `practise`: one sentence that says exactly what is practised, in the key words of every goal, and how far it goes: which numbers, words or facts, and in which forms they come up in this story.
- `mistakes`: one sentence with two or three of the `usual_mistakes`, told with the things of this story. They become the traps.
- `harder`: one sentence that says how it starts and how it ends, at this level, with real examples of what gets harder.

Rules:

- Between 60 and 90 words in all, five sentences. Short, plain words that a parent understands at once. British English.
- Stay inside the `goals`, the child's age and the `level`. Nothing that children only learn in a later year.
- [maths] Whole numbers go up to 20 in Year 1, up to 100 in Year 2 and up to 1000 in Year 3. Only a goal that goes further may.
- [english, science, computing, humanities] Name two or three of the words, rules or facts that it's about. All of them are true and right everywhere in the world.
- [science] Check each fact that you name. An animal or a plant is in a place where it really lives, so no zebra in a jungle. Nothing happens only at one number if it also happens elsewhere: water turns into a gas at any temperature, and at 100°C it boils.
- It has to work in one of the `kinds`. The games show words and numbers and nothing else, so never write about pictures, drawings, sound, timers, points, levels or prizes. Where children would have to look at a scale, a jug, a clock or a map, say how it comes up in words and numbers.
- Something different in each step: never one word, number or fact again and again.
- Don't write a question, a sum with its answer, or a list. Somebody else does that.
- It suits every country and every faith. No brands, no real people, no fighting, nothing sad.
