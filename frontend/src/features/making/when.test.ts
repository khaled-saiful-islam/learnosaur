import { afterEach, expect, test, vi } from "vitest";
import { inWords } from "./when";

const now = new Date(2026, 11, 28, 14, 0);

/** What this device's own clock looks like: 12 or 24 hours, whatever the language is */
function deviceSays(hourCycle: "h12" | "h23") {
  const Real = Intl.DateTimeFormat;
  vi.stubGlobal("Intl", {
    ...Intl,
    DateTimeFormat: function (locale?: string, options?: Intl.DateTimeFormatOptions) {
      return new Real(locale ?? "ms-MY", locale ? options : { ...options, hourCycle });
    },
  });
}
afterEach(() => {
  vi.unstubAllGlobals();
});

test.each([
  ["later today", new Date(2026, 11, 28, 21, 20), "h12", "today at 9:20 PM"],
  ["tomorrow morning", new Date(2026, 11, 29, 9, 20), "h12", "tomorrow at 9:20 AM"],
  ["on a 24-hour clock", new Date(2026, 11, 28, 21, 20), "h23", "today at 21:20"],
  ["just after midnight", new Date(2026, 11, 29, 0, 5), "h23", "tomorrow at 00:05"],
] as const)("%s", (_when, time, clock, words) => {
  deviceSays(clock);
  // Some systems put a narrow space before PM.
  expect(inWords(time, now).replaceAll(/\s/g, " ")).toBe(words);
});
