import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { startAgainAfterBack } from "./startAgain";

const page = document.documentElement.dataset;
const app = document.createElement("div");
const load = vi.fn();
const tell = (type: string, persisted: boolean) =>
  window.dispatchEvent(new PageTransitionEvent(type, { persisted }));

startAgainAfterBack(app, load);
beforeEach(() => {
  vi.useFakeTimers();
  page.app = "open";
  app.hidden = false;
  load.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  delete page.app;
});

test("a page that has just opened stays as it is", () => {
  tell("pageshow", false);
  vi.advanceTimersByTime(60_000);
  expect(app.hidden).toBe(false);
  expect(load).not.toHaveBeenCalled();
  expect(page.app).toBe("open");
});

// Some browsers may not say that they kept it.
test.each([true, false])("a page the browser brings back starts again (it says so: %s)", (says) => {
  tell("pagehide", says);
  expect(app.hidden).toBe(true);
  tell("pageshow", says);
  expect(load).toHaveBeenCalledOnce();
});

test("if that's slow, index.html says so and offers to try again", () => {
  tell("pagehide", true);
  tell("pageshow", true);
  vi.advanceTimersByTime(4_999);
  expect(page.app).toBe("open");
  vi.advanceTimersByTime(1);
  expect(page.app).toBe("slow");
});
