import type { GameContent } from "../features/games/content";

/** As long as the server allows: 80 characters for words, 160 for a reason, and one huge word. */
const fill = (start: string, length: number) =>
  `${start} ${"and then a little more ".repeat(10)}`.slice(0, length - 1).trimEnd() + ".";
const WIDE = "Honorificabilitudinitatibus";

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
      items: Array.from({ length: 24 }, (_, i) => ({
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
];
