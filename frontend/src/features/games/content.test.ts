import { expect, test } from "vitest";
import type { GameContent, GameType } from "./content";
import { SAMPLES } from "../../test/samples";

const item = { id: "i1", why: "Because." };
/** One of each, with every field we know. TypeScript checks these against our types. */
const OURS: { [T in GameType]: Extract<GameContent, { type: T }> } = {
  sort: {
    type: "sort",
    groups: [{ id: "a", label: "Even" }],
    items: [{ ...item, text: "2", group: "a" }],
  },
  match: { type: "match", pairs: [{ ...item, left: "1 + 1", right: "2" }] },
  order: { type: "order", items: [{ ...item, ask: "Smallest first", cards: ["1", "2", "3"] }] },
  spot: {
    type: "spot",
    items: [{ ...item, ask: "Which?", lines: ["1 = 1", "1 = 2"], wrong: 1, fix: "2 = 2" }],
  },
  quick: { type: "quick", items: [{ ...item, ask: "1 + 1", choices: ["2", "3"], answer: 0 }] },
};

/** The names of the fields and the kinds of values, but not the values themselves. */
function shapeOf(value: unknown): unknown {
  if (Array.isArray(value)) return [...new Set(value.map((it) => JSON.stringify(shapeOf(it))))];
  if (typeof value !== "object" || value === null) return typeof value;
  const fields = Object.entries(value).filter(([name]) => name !== "say" && name !== "goal");
  return Object.fromEntries(
    fields.sort(([a], [b]) => a.localeCompare(b)).map(([name, it]) => [name, shapeOf(it)]),
  );
}

test("the server's games have the shapes the screens expect", () => {
  expect(new Set(SAMPLES.map(({ content }) => content.type))).toEqual(new Set(Object.keys(OURS)));
  for (const { title, content } of SAMPLES)
    expect(shapeOf(content), title).toEqual(shapeOf(OURS[content.type]));
});
