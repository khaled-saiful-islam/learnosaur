import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { takeSurprises } from "./server";

/**
 * Every test has a clock of its own, which only moves when the test waits, taps or types. So
 * "within a second" means the same on a busy computer. On the real clock, a test that got no turn
 * for a second had already given up. To let time go by, use `pass` from clock.ts. Only what the
 * animations draw isn't on it: see useNeck.test.ts.
 */
beforeEach(() => {
  vi.useFakeTimers();
});
/**
 * `userEvent.setup()` moves that clock by itself, and the page gets a turn after each tap: a test
 * that plays a game to its end would otherwise see the first question for ever. `userEvent.click()`
 * without setup() isn't here, because it would wait for ever.
 */
vi.mock(import("@testing-library/user-event"), async (load) => {
  const { userEvent: real, ...rest } = await load();
  const setup: typeof real.setup = (options) =>
    real.setup({
      advanceTimers: async (ms) => {
        await vi.advanceTimersByTimeAsync(ms);
      },
      ...options,
    });
  const userEvent = { setup } as typeof real;
  return { ...rest, userEvent, default: userEvent };
});

beforeEach(() => {
  // jsdom has no media queries. Say "less movement, please", so tests don't wait for animations.
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  // It has no sizes either. Everything is measured once, as 0.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(readonly measure: () => void) {}
      observe() {
        this.measure();
      }
      disconnect() {}
    },
  );
  vi.stubGlobal("scrollTo", () => undefined);
  document.elementFromPoint = () => null;
  // Testing Library only knows Jest's clock. This lets it move ours, so a test's clock never has to
  // run by itself: on a busy computer, "150 ms later" would be half a second later.
  vi.stubGlobal("jest", { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) });
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  expect(takeSurprises(), "requests the test didn't expect").toEqual([]);
  window.history.replaceState(null, "", "/");
  document.cookie = "learnosaur_page=; Path=/; Max-Age=0";
});
