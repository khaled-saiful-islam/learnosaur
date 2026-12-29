import type { GameContent } from "../features/games/content";

/**
 * English games, as wordy as the AI may write them: 60 letters in a question, 120 in a reason, 25 in
 * half a pair or on a nest, 30 on a stone and 20 on a plate. `making/prompts` has these numbers.
 */
export const WORDY: { title: string; content: GameContent }[] = [
  {
    title: "What does this word do?",
    content: {
      type: "sort",
      groups: [
        { id: "a", label: "Adjectives, for a thing" },
        { id: "b", label: "Adverbs: how it happened" },
        { id: "c", label: "Conjunctions join things" },
        { id: "d", label: "Prepositions" },
      ],
      items: [
        ["uncomfortable", "a"],
        ["The mischievous chimpanzee swung through the tall trees.", "a"],
        ["extraordinarily", "b"],
        ["She answered every single question thoughtfully and well.", "b"],
        ["although", "c"],
        ["We stayed at home because the thunderstorm was frightening.", "c"],
        ["underneath", "d"],
        ["The keys were hiding underneath the enormous wardrobe.", "d"],
      ].map(([text = "", group = ""], i) => ({
        id: `i${String(i + 1)}`,
        text,
        group,
        why: "Say what the word does. An adjective describes a noun, an adverb a verb, and a conjunction joins two bits of a sentence.",
      })),
    },
  },
  {
    title: "Words that sound the same",
    content: {
      type: "match",
      pairs: [
        ["their", "it belongs to them"],
        ["there", "in that place, not here"],
        ["they're", "they are, made shorter"],
        ["extraordinarily", "in a very unusual way"],
        ["misunderstanding", "getting the wrong meaning"],
        ["Their dog is over there.", "somewhere else, not here"],
        ["responsibility", "a job that you look after"],
        ["You're late for your tea.", "you are, made shorter"],
      ].map(([left = "", right = ""], i) => ({
        id: `p${String(i + 1)}`,
        left,
        right,
        why: "'Their' has 'heir' in it, someone who owns things. 'There' has 'here' in it, a place. 'They're' is short for 'they are'.",
      })),
    },
  },
  {
    title: "Put the sentence together",
    content: {
      type: "order",
      items: [
        [
          "Once upon a time,",
          "a caterpillar",
          "hungrily munched",
          "through everything",
          "in the garden.",
        ],
        ["their", "there", "they're", "though", "thoughtful"],
        ["uncharacteristically", "uncomfortable", "underneath", "unquestionable"],
        [
          "First, they woke up.",
          "Then they had a wash",
          "After that, they ate",
          "At last, they left.",
        ],
      ].map((cards, i) => ({
        id: `i${String(i + 1)}`,
        ask:
          i % 2
            ? "Put these words in the order a dictionary would have them."
            : "Put the parts in order, so that they tell the whole story.",
        cards,
        why: "Look at the first letter. If it's the same, look at the second one, and go on until you find two letters that differ.",
      })),
    },
  },
  {
    title: "Which sentence has a slip?",
    content: {
      type: "spot",
      items: [
        [
          "Their going to the seaside.",
          "There are 3 cats over there.",
          "They're late for their lesson.",
          "They're going to the seaside.",
        ],
        [
          "The childrens' coats are wet.",
          "The dog's tail is very fluffy.",
          "Both girls' bags are upstairs.",
          "The children's coats are wet.",
        ],
        [
          "“Where are you” asked an owl.",
          "“I'm underneath,” said an ant.",
          "“Hello,” whispered the mouse.",
          "“Where are you?” asked an owl.",
        ],
      ].map(([slip = "", one = "", two = "", fix = ""], i) => ({
        id: `i${String(i + 1)}`,
        ask: "Which sentence isn't right? Read each of them out loud.",
        lines: [one, slip, two],
        wrong: 1,
        fix,
        why: "Say 'they are' instead of 'they're'. If it still makes sense, that's the word you need. If not, it's another one.",
      })),
    },
  },
  {
    title: "Quick, which word fits?",
    content: {
      type: "quick",
      items: [
        ["The twins forgot ___ umbrellas when it rained yesterday.", "their", "there", "they're"],
        [
          "Which word means the same as “astonishingly surprising”?",
          "extraordinary",
          "uncomfortable",
          "straightforward",
        ],
        [
          "Which ending makes “respons” into a thing you look after?",
          "responsibility",
          "responsiveness",
          "irresponsibly",
        ],
        [
          "Which one is a whole sentence, with everything it needs?",
          "The tiny frog jumped over the enormous puddle.",
          "Jumping over the enormous puddle by the old gate.",
          "The tiny frog beside the enormous muddy puddle.",
        ],
      ].map(([ask = "", ...choices], i) => ({
        id: `i${String(i + 1)}`,
        ask,
        choices,
        answer: 0,
        why: "Something belongs to them, so it's 'their'. 'There' is a place, and 'they're' is short for 'they are'. Try each one out.",
      })),
    },
  },
];
