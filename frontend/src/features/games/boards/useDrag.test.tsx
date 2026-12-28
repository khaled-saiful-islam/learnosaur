import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { useDrag, type Point } from "./useDrag";

const onDrag = vi.fn<(finger: Point, by: Point, isFar: boolean) => void>();
const onLetGo = vi.fn<(finger: Point | null) => void>();
const onTap = vi.fn();

function Egg() {
  const { handlers, wasDragged } = useDrag({ onLift: () => true, onDrag, onLetGo });
  return (
    <button
      type="button"
      {...handlers}
      onClick={(click) => {
        if (!wasDragged(click)) onTap(click.detail);
      }}
    >
      Egg
    </button>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom doesn't have it.
  Element.prototype.setPointerCapture = vi.fn();
  render(<Egg />);
});
const egg = () => screen.getByRole("button");

/** Put a finger down, move it along these distances to the right, and let go. */
function slide(distances: number[], end: "pointerUp" | "pointerCancel" = "pointerUp") {
  const at = (x: number) => ({ button: 0, clientX: 100 + x, clientY: 100, pointerId: 1 });
  fireEvent.pointerDown(egg(), at(0));
  for (const x of distances) fireEvent.pointerMove(egg(), at(x));
  fireEvent[end](egg(), at(distances.at(-1) ?? 0));
}
/** The browser sends this after a mouse, and after a finger that hardly moved. */
const browserClicks = () => fireEvent.click(egg(), { detail: 1 });

test("a finger that hardly moves taps", () => {
  slide([3, 6]);
  browserClicks();
  expect(onDrag).not.toHaveBeenCalled();
  expect(onLetGo).not.toHaveBeenCalled();
  expect(onTap).toHaveBeenCalledTimes(1);
});

test("a shaky tap is a tap: it goes back, and it's heard once", () => {
  slide([5, 12, 20, 12]);
  expect(onDrag).toHaveBeenLastCalledWith(expect.anything(), { x: 12, y: 0 }, false);
  expect(onLetGo.mock.calls).toEqual([[null]]);
  // After this much a phone doesn't send a click of its own, but a mouse does.
  expect(onTap.mock.calls).toEqual([[1]]);
  browserClicks();
  expect(onTap).toHaveBeenCalledTimes(1);
});

test("a drag is let go where the finger is, and isn't a tap", () => {
  slide([20, 60, 90]);
  expect(onDrag).toHaveBeenLastCalledWith(expect.anything(), { x: 90, y: 0 }, true);
  expect(onLetGo.mock.calls).toEqual([[{ x: 190, y: 100 }]]);
  browserClicks();
  expect(onTap).not.toHaveBeenCalled();
});

test("brought back to where it was, it isn't dropped, and that isn't a tap either", () => {
  slide([30, 90, 25]);
  expect(onDrag).toHaveBeenLastCalledWith(expect.anything(), { x: 25, y: 0 }, false);
  expect(onLetGo.mock.calls).toEqual([[null]]);
  browserClicks();
  expect(onTap).not.toHaveBeenCalled();
});

test.each([20, 90])("if the browser takes the finger away after %i px, nothing counts", (x) => {
  slide([x], "pointerCancel");
  expect(onLetGo.mock.calls).toEqual([[null]]);
  expect(onTap).not.toHaveBeenCalled();
});

test("after a drag, a key or a screen reader is still a tap", async () => {
  slide([90]);
  egg().focus();
  await userEvent.setup().keyboard("{Enter}");
  expect(onTap.mock.calls).toEqual([[0]]);
});

test("after a drag, the next tap counts", () => {
  slide([90]);
  browserClicks();
  slide([0]);
  browserClicks();
  expect(onTap).toHaveBeenCalledTimes(1);
});
