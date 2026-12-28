import { expect, test } from "vitest";
import { meetingAt, nearest } from "./meet";

const TEETH = 12;

test("a top comes down onto its bottom, and the teeth of the crack fit into each other", () => {
  const by = meetingAt({ x: 10, y: 20, height: 80 }, { x: 200, y: 300, height: 90 }, "top", TEETH);
  expect(by.x).toBe(190);
  expect(20 + by.y + 80).toBe(300 + TEETH);
});

test("a bottom comes up under its top", () => {
  const by = meetingAt(
    { x: 200, y: 300, height: 90 },
    { x: 10, y: 20, height: 80 },
    "bottom",
    TEETH,
  );
  expect(by.x).toBe(-190);
  expect(300 + by.y).toBe(20 + 80 - TEETH);
});

const box = (x: number, y: number) => ({ x, y, width: 100, height: 70 });
const TWO = [
  { id: "left", box: box(0, 200) },
  { id: "right", box: box(110, 200) },
];

test("someone means the half they let go over, or just above", () => {
  expect(nearest(box(5, 190), TWO)).toBe("left");
  expect(nearest(box(5, 140), TWO)).toBe("left");
  expect(nearest(box(90, 170), TWO)).toBe("right");
});

test("letting go anywhere else means nothing", () => {
  expect(nearest(box(5, 20), TWO)).toBeNull();
  expect(nearest(box(400, 200), TWO)).toBeNull();
  expect(nearest(box(5, 190), [])).toBeNull();
});
