import { expect, test } from "vitest";
import { PHRASES } from "./phrases";

// The server refuses anything longer, and anything it can't find in its own copy of the list.
test("each phrase is short enough to be spoken, and is there once", () => {
  const all = Object.values(PHRASES);
  expect(new Set(all).size).toBe(all.length);
  for (const phrase of all) {
    expect(phrase).toBe(phrase.trim());
    expect(phrase.length).toBeGreaterThan(0);
    expect(phrase.length).toBeLessThanOrEqual(160);
  }
});

test("the server can say each of them, and nothing that isn't here", () => {
  const theirs = import.meta.glob<string[]>("../../../../backend/app/voice/phrases.json", {
    eager: true,
    import: "default",
  });
  expect(Object.values(theirs)).toEqual([Object.values(PHRASES)]);
});
