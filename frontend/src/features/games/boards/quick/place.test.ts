import { expect, test } from "vitest";
import { landOn, layoutFor, leapAt, petalsAround, placeRun, stemPath } from "./place";

test("the dinosaur waits on the ground, under the flowers and inside the stage", () => {
  for (const width of [320, 390, 768, 1024, 1440, 2560])
    for (const path of [76, 104, 158]) {
      const { home, scale } = placeRun({ width, height: 500 }, path, []);
      expect(home.x - 98 * scale).toBeGreaterThanOrEqual(0);
      expect(home.x + 90 * scale).toBeLessThan(width);
      expect(home.y).toBeLessThan(500);
      expect(home.y - 124 * scale, "its head").toBeGreaterThanOrEqual(500 - path);
    }
});

test("a jump starts and ends where it should, and goes over the top", () => {
  const from = { x: 80, y: 480 };
  for (const to of [
    { x: 90, y: 200 },
    { x: 700, y: 320 },
    { x: 300, y: 480 },
  ]) {
    expect(leapAt(from, to, 0, 1)).toEqual(from);
    expect(leapAt(from, to, 1, 1)).toEqual(to);
    const heights = Array.from({ length: 21 }, (_, i) => leapAt(from, to, i / 20, 1).y);
    expect(Math.min(...heights)).toBeLessThan(Math.min(from.y, to.y));
  }
});

test("a stem goes from its flower to the ground", () => {
  expect(stemPath({ x: 100, top: 50, bottom: 120 }, 300, 0)).toMatch(/^M100 108Q.* 300$/);
});

test.each([
  [110, 80],
  [330, 72],
  [170, 190],
])("petals stand all around a flower of %i by %i, and point away from it", (width, height) => {
  const petals = petalsAround(width, height, 28, 20);
  expect(petals.length).toBeGreaterThan(14);
  for (const { x, y, turn } of petals) {
    const angle = ((turn - 90) * Math.PI) / 180;
    const from = Math.hypot(x - width / 2, y - height / 2);
    const tip = Math.hypot(
      x + 4 * Math.cos(angle) - width / 2,
      y + 4 * Math.sin(angle) - height / 2,
    );
    expect(tip, `${String(x)} ${String(y)}`).toBeGreaterThan(from);
  }
  // On every side
  expect(petals.some(({ y }) => y === 0)).toBe(true);
  expect(petals.some(({ y }) => y === height)).toBe(true);
  expect(petals.some(({ x }) => x < 28 && x >= 0)).toBe(true);
  expect(petals.some(({ x }) => x > width - 28)).toBe(true);
});

test("a flower that hasn't been measured has no petals yet", () => {
  expect(petalsAround(0, 0, 28, 20)).toEqual([]);
});

const PHONE = { width: 366, rem: 16 };
const COMPUTER = { width: 940, rem: 16 };
test.each([
  ["two numbers", ["3", "2"], PHONE, 2, "big"],
  ["three numbers", ["14", "15", "16"], PHONE, 3, "big"],
  ["hundreds", ["100", "90", "64"], PHONE, 3, "big"],
  ["hundreds", ["100", "90", "64"], { width: 296, rem: 16 }, 2, "big"],
  ["thousands", ["1,000", "900", "640"], PHONE, 3, "medium"],
  ["hundreds in large text", ["100", "90", "64"], { ...PHONE, rem: 32 }, 2, "medium"],
  ["four numbers", ["14", "15", "16", "17"], PHONE, 2, "big"],
  ["four numbers", ["14", "15", "16", "17"], COMPUTER, 4, "huge"],
  ["two numbers", ["3", "2"], COMPUTER, 2, "huge"],
  ["words", ["Triangle", "Square"], PHONE, 2, "medium"],
  ["a very long word", ["Honorificabilitudinitatibus", "Yes"], PHONE, 1, "small"],
  ["sentences", ["A whale is a mammal, not a fish", "It's a fish"], PHONE, 1, "small"],
  ["sentences", ["A whale is a mammal, not a fish", "It's a fish"], COMPUTER, 2, "small"],
  ["numbers in large text", ["14", "15", "16"], { ...PHONE, rem: 32 }, 3, "medium"],
])("no word on a flower is broken: %s (%#)", (_, choices, room, columns, size) => {
  expect(layoutFor(choices, room)).toEqual({ columns, size });
});

test("on a phone that's held sideways the words aren't huge, so the whole flower is in view", () => {
  const sideways = { width: 820, rem: 16, isLow: true };
  expect(layoutFor(["3", "2"], sideways)).toEqual({ columns: 2, size: "big" });
  expect(layoutFor(["3", "2"], { ...sideways, isLow: false }).size).toBe("huge");
});

test("on the last flower of a phone, its nose stays on the screen", () => {
  const place = placeRun({ width: 390, height: 500 }, 116, [
    { x: 72, top: 300, bottom: 380 },
    { x: 334, top: 300, bottom: 380 },
  ]);
  expect(landOn(place, 0)).toMatchObject({ x: 72 });
  expect((landOn(place, 1)?.x ?? 999) + 90 * place.scale).toBeLessThanOrEqual(390);
  expect(landOn(place, 2)).toBeUndefined();
});
