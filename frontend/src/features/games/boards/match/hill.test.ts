import { expect, test } from "vitest";
import { familyOf } from "./hill";

/** [stage width, strip, height of the shells] on real screens, the last two held sideways and the owner's */
const SCREENS = [
  [390, 72, 150],
  [390, 72, 352],
  [360, 55, 270],
  [768, 133, 640],
  [1440, 102, 330],
  [740, 44, 190],
  [2560, 140, 440],
] as const;
const COUNTS = [1, 14, 16, 24];

test.each(SCREENS)(
  "at %i px everyone is on the screen, waiting or cheering",
  (width, strip, block) => {
    for (const total of COUNTS)
      for (const party of [false, true]) {
        const { parent, babies } = familyOf(total, { width, strip, block }, party);
        expect(babies).toHaveLength(total);
        for (const { left, bottom, size } of [parent, ...babies]) {
          expect(left).toBeGreaterThanOrEqual(0);
          expect(left + size).toBeLessThanOrEqual(width);
          expect(bottom).toBeGreaterThanOrEqual(0);
        }
        const places = new Set(
          babies.map(({ left, bottom }) => `${String(left)} ${String(bottom)}`),
        );
        expect(places.size, "nobody stands on someone else's place").toBe(total);
        for (const { size } of babies) expect(size).toBeGreaterThanOrEqual(20);
      }
  },
);

test.each(SCREENS)(
  "at %i px those who wait stay out of the way of the words",
  (width, strip, block) => {
    const { babies } = familyOf(24, { width, strip, block }, false);
    // They stand on the hill above the shells, below the question.
    for (const { bottom, size } of babies) {
      expect(bottom).toBeGreaterThanOrEqual(block - 12);
      expect(bottom + size).toBeLessThanOrEqual(block + strip + 6);
    }
  },
);

test("at the finish they're bigger, and come down to the front", () => {
  const room = { width: 1440, strip: 102, block: 330 };
  const waiting = familyOf(16, room, false).babies[0];
  const cheering = familyOf(16, room, true).babies[0];
  expect(cheering?.size).toBeGreaterThan((waiting?.size ?? 0) * 1.3);
  expect(cheering?.bottom).toBeLessThan(waiting?.bottom ?? 0);
});
