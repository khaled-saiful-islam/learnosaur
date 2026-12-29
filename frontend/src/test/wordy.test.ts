import { expect, test } from "vitest";
import { WORDY } from "./wordy";

/** What the AI may write at most, as in `backend/app/making/prompts` */
const MOST: Record<string, number> = {
  title: 30,
  why: 120,
  label: 25,
  left: 25,
  right: 25,
  lines: 30,
  fix: 30,
};
const CARD = 20;
const TEXT = 60;

/** Every text of a game, with the name of its place */
function textsIn(part: unknown, place = ""): [string, string][] {
  if (typeof part === "string") return [[place, part]];
  if (Array.isArray(part)) return part.flatMap((each) => textsIn(each, place));
  if (part === null || typeof part !== "object") return [];
  return Object.entries(part).flatMap(([name, each]) => textsIn(each, name));
}

test.each(WORDY)("$title: as wordy as a real game can be, and no more", (game) => {
  const cards =
    game.content.type === "order" ? game.content.items.flatMap(({ cards }) => cards) : [];
  const texts = textsIn(game);
  for (const [place, text] of texts) {
    const most = cards.includes(text) ? CARD : (MOST[place] ?? TEXT);
    expect(text.length, `${place}: ${text}`).toBeLessThanOrEqual(most);
  }
  // The longest reason is what the paper has to have room for.
  const reasons = texts.filter(([place]) => place === "why").map(([, text]) => text.length);
  expect(Math.max(...reasons)).toBeGreaterThan(110);
});
