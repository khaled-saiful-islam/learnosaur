import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { takeSurprises } from "./server";

beforeEach(() => {
  // jsdom has no media queries. Say "less movement, please", so tests don't wait for animations.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("scrollTo", () => undefined);
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  expect(takeSurprises(), "requests the test didn't expect").toEqual([]);
  window.history.replaceState(null, "", "/");
  document.cookie = "learnosaur_page=; Path=/; Max-Age=0";
});
