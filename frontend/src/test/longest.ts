import type { GameContent, QuickContent, SpotContent } from "../features/games/content";

/** As long as the server allows: 80 characters for words, 160 for a reason, and one huge word. */
const fill = (start: string, length: number) =>
  `${start} ${"and then a little more ".repeat(10)}`.slice(0, length - 1).trimEnd() + ".";
const WIDE = "Honorificabilitudinitatibus";
/** As many as the server allows */
const MOST = 24;

const items = <T>(make: (i: number) => T) =>
  Array.from({ length: MOST }, (_, i) => ({
    id: `i${String(i + 1)}`,
    ask: fill(`Number ${String(i)}: read each of these`, 80),
    why: fill(`Reason ${String(i)}: look at it again`, 160),
    ...make(i),
  }));

export const LONGEST_SPOT: SpotContent = {
  type: "spot",
  items: items((i) => ({
    lines: [
      fill(`Stone ${String(i)} says a whale is a fish`, 80),
      `${WIDE}${String(i)}`,
      fill("A stone with as many words as we allow", 80),
      "1,000,000,000 + 1 = 1,000,000,001",
    ].slice(0, 4 - (i % 3)),
    wrong: 0,
    fix: fill(`Stone ${String(i)} says a whale is a mammal`, 80),
  })),
};

export const LONGEST_QUICK: QuickContent = {
  type: "quick",
  items: items((i) => ({
    choices: [
      fill(`Flower ${String(i)} has as many words as we allow`, 80),
      `${WIDE}${String(i)}`,
      "1,000,000,000",
      "Yes",
    ].slice(0, 4 - (i % 3)),
    answer: 0,
  })),
};

/** One for each kind of game, to see that nothing is ever cut off. */
export const LONGEST: { title: string; content: GameContent }[] = [
  {
    title: fill("The longest sorting game", 80),
    content: {
      type: "sort",
      groups: [
        { id: "a", label: fill("Animals that live in the sea", 80) },
        { id: "b", label: WIDE },
        { id: "c", label: "1,000,000,000" },
        { id: "d", label: "Yes" },
      ],
      items: Array.from({ length: MOST }, (_, i) => ({
        id: `i${String(i + 1)}`,
        text: [
          fill(`Number ${String(i)} is a whale`, 80),
          `${WIDE}${String(i)}`,
          String(10 ** (i % 15) + i),
        ][i % 3] as string,
        // Nearly all of them in one nest, with another nest's name above it on a phone
        group: ["a", "b", "d"][i] ?? "c",
        why: fill(`Reason ${String(i)}: look at it again`, 160),
      })),
    },
  },
  {
    title: fill("The longest matching game", 80),
    content: {
      type: "match",
      pairs: Array.from({ length: 24 }, (_, i) => ({
        id: `p${String(i + 1)}`,
        left: [
          fill(`Top ${String(i)} is about a whale`, 80),
          `${WIDE}${String(i)}`,
          `${String(i)} × 4`,
        ][i % 3] as string,
        right: [
          String(i * 4),
          fill(`Bottom ${String(i)} is about the sea`, 80),
          `${WIDE}${String(i)}`,
        ][i % 3] as string,
        why: fill(`Reason ${String(i)}: look at it again`, 160),
      })),
    },
  },
  {
    title: fill("The longest putting-in-order game", 80),
    content: {
      type: "order",
      items: Array.from({ length: 24 }, (_, i) => ({
        id: `i${String(i + 1)}`,
        ask: fill(`Number ${String(i)} is a story`, 80),
        cards: [
          fill(`First, ${String(i)} little eggs`, 80),
          `${WIDE}${String(i)}`,
          "1,000,000,000",
          fill("Then all of them hatched", 80),
          "Yes",
        ].slice(0, 5 - (i % 3)),
        why: fill(`Reason ${String(i)}: look at it again`, 160),
      })),
    },
  },
  { title: fill("The longest game with stones", 80), content: LONGEST_SPOT },
  { title: fill("The longest game with flowers", 80), content: LONGEST_QUICK },
];
