import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { point, type Pointer } from "../../../test/fingers";
import { followPointer } from "./followPointer";

const hears = {
  onLift: vi.fn(),
  onMove: vi.fn(),
  onDrop: vi.fn(),
  onCancel: vi.fn(),
};
const tapped = vi.fn();
let egg: HTMLElement;
let stop: () => void;

beforeEach(() => {
  vi.clearAllMocks();
  egg = document.createElement("button");
  egg.addEventListener("click", tapped);
  egg.addEventListener("pointerdown", (event) => {
    stop = followPointer(event, hears);
  });
  document.body.append(egg);
});
afterEach(() => {
  stop();
  egg.remove();
});

const down = (by: Pointer["by"]) => point("pointerDown", egg, { by, x: 100, y: 100 });
const move = (x: number, y = 100) => point("pointerMove", egg, { x, y });
const up = (x: number, y = 100) => point("pointerUp", egg, { x, y });
/** What the browser sends after a finger or the mouse. A key says 0. */
const click = (detail = 1) => fireEvent.click(egg, { detail });
const escape = () => fireEvent.keyDown(document.body, { key: "Escape" });

test("a mouse picks it up after 6 px, and not before", () => {
  down("mouse");
  move(105);
  expect(hears.onLift).not.toHaveBeenCalled();
  move(106);
  expect(hears.onLift).toHaveBeenCalledExactlyOnceWith({ x: 106, y: 100 });
  move(300, 40);
  expect(hears.onMove).toHaveBeenLastCalledWith({ x: 300, y: 40 });
  up(300, 40);
  expect(hears.onDrop).toHaveBeenCalledExactlyOnceWith({ x: 300, y: 40 });
  expect(hears.onCancel).not.toHaveBeenCalled();
});

test("a mouse button that came up where the page couldn't see it puts the egg back", () => {
  down("mouse");
  move(120);
  // The next thing the page hears is a mouse that moves with no button down.
  point("pointerMove", egg, { by: "mouse", x: 300, y: 40, buttons: 0 });
  expect(hears.onCancel).toHaveBeenCalledOnce();
  move(320);
  expect(hears.onDrop).not.toHaveBeenCalled();
});

test("a click with a hand that shakes is still a click", () => {
  down("mouse");
  move(103, 103);
  up(103, 103);
  click();
  expect(tapped).toHaveBeenCalledOnce();
  expect(hears.onDrop).not.toHaveBeenCalled();
});

test("a finger picks it up after it has rested for a moment", () => {
  down("touch");
  vi.advanceTimersByTime(299);
  expect(hears.onLift).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(hears.onLift).toHaveBeenCalledExactlyOnceWith({ x: 100, y: 100 });
});

test("a finger is never quite still, and it's picked up where the finger is by then", () => {
  down("touch");
  move(104, 105);
  vi.advanceTimersByTime(300);
  expect(hears.onLift).toHaveBeenCalledExactlyOnceWith({ x: 104, y: 105 });
});

test("a finger that moves at once scrolls or swipes, and picks up nothing", () => {
  down("touch");
  move(100, 112);
  vi.advanceTimersByTime(1000);
  move(100, 300);
  up(100, 300);
  expect(hears.onLift).not.toHaveBeenCalled();
  expect(hears.onDrop).not.toHaveBeenCalled();
});

test("a short tap picks up nothing, also later", () => {
  down("touch");
  vi.advanceTimersByTime(100);
  up(100);
  click();
  vi.advanceTimersByTime(1000);
  expect(tapped).toHaveBeenCalledOnce();
  expect(hears.onLift).not.toHaveBeenCalled();
});

test("the browser's click after a drag isn't a tap, but a key and the next tap are", () => {
  down("mouse");
  move(200);
  up(200);
  click();
  expect(tapped).not.toHaveBeenCalled();
  click(0);
  expect(tapped).toHaveBeenCalledOnce();
  down("mouse");
  up(100);
  click();
  expect(tapped).toHaveBeenCalledTimes(2);
});

test.each([
  ["Escape", escape],
  ["the browser takes the finger away", () => point("pointerCancel", egg, { x: 200, y: 100 })],
  ["the window is left", () => fireEvent.blur(window)],
])("it goes back when %s, and letting go later does nothing", (_, happens) => {
  down("mouse");
  move(200);
  happens();
  expect(hears.onCancel).toHaveBeenCalledOnce();
  move(300);
  up(300);
  click();
  expect(hears.onDrop).not.toHaveBeenCalled();
  expect(hears.onMove).not.toHaveBeenCalled();
  expect(tapped).not.toHaveBeenCalled();
});

test("Escape before it's picked up belongs to the page", () => {
  down("mouse");
  escape();
  move(200);
  expect(hears.onLift).toHaveBeenCalledOnce();
});

test("holding a finger there opens no menu of the browser", () => {
  const menu = () => fireEvent.contextMenu(egg);
  expect(menu()).toBe(true);
  down("touch");
  vi.advanceTimersByTime(300);
  expect(menu()).toBe(false);
  up(100);
  expect(menu()).toBe(true);
});

test("another finger changes nothing", () => {
  down("touch");
  vi.advanceTimersByTime(300);
  const other = new Event("pointerup", { bubbles: true });
  Object.assign(other, { pointerId: 2, clientX: 5, clientY: 5 });
  fireEvent(egg, other);
  expect(hears.onDrop).not.toHaveBeenCalled();
});
