import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { takeSurprises } from "./server";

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
  // Testing Library only knows Jest's clock. This lets it move ours, so a test's clock never has to
  // run by itself: on a busy computer, "150 ms later" would be half a second later.
  vi.stubGlobal("jest", { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) });
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  expect(takeSurprises(), "requests the test didn't expect").toEqual([]);
  window.history.replaceState(null, "", "/");
  document.cookie = "learnosaur_page=; Path=/; Max-Age=0";
});
