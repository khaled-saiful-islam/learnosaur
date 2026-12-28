import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { pass } from "../../../../test/clock";
import { mouthOf, placeThings } from "./place";
import { useNeck } from "./useNeck";

// The animations keep the requestAnimationFrame they find when they're loaded, and that's the real
// one. This one is on the test's own clock.
vi.hoisted(() => {
  globalThis.requestAnimationFrame = (draw) =>
    window.setTimeout(() => {
      draw(performance.now());
    }, 16);
});

const nests = (width: number, top: number) => ({
  a: { left: 10, top, width: width / 2 - 20 },
  b: { left: width / 2 + 10, top, width: width / 2 - 20 },
});
const UPRIGHT = placeThings({ width: 390, height: 500 }, nests(390, 300));
const SIDEWAYS = placeThings({ width: 844, height: 290 }, nests(844, 190));
const hangsAt = (place: typeof UPRIGHT) => {
  const { x, y } = mouthOf(place, place.rest, 1);
  return `translate(${String(x)}px, ${String(y)}px)`;
};

test.each([true, false])(
  "a phone that's turned during a move still has its egg on the screen (calm: %s)",
  async (calm) => {
    const { result, unmount } = renderHook(() => useNeck(UPRIGHT, calm));
    const hangs = (place: typeof UPRIGHT) =>
      waitFor(() => {
        expect(result.current.egg.get()).toContain(hangsAt(place));
      });
    act(() => {
      result.current.settle(UPRIGHT);
    });
    await hangs(UPRIGHT);
    act(() => {
      result.current.begin();
      result.current.settle(SIDEWAYS);
    });
    // Not in the middle of the move
    await pass(60);
    await hangs(UPRIGHT);
    act(() => {
      result.current.end();
    });
    await hangs(SIDEWAYS);
    // Leaving draws once more. The animations wait for that, and the next test has another clock.
    unmount();
    await pass(50);
  },
);
