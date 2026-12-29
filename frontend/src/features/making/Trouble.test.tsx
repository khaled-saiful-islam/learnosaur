import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Trouble } from "./Trouble";

/** What's above the message may come after it. The browser tests look at the real page. */
const shown = vi.fn();
let pageChanges: () => void;
let watched: Element[];

beforeEach(() => {
  shown.mockClear();
  watched = [];
  Element.prototype.scrollIntoView = shown;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(measure: () => void) {
        pageChanges = () => {
          if (watched.length > 0) measure();
        };
      }
      observe(part: Element) {
        watched = [part];
        pageChanges();
      }
      disconnect() {
        watched = [];
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

test("the message comes into view, and again when the page above it changes", () => {
  render(<Trouble says="It didn't work this time." />);
  expect(shown).toHaveBeenCalledTimes(1);
  expect(shown.mock.contexts[0]).toContainElement(screen.getByRole("alert"));
  expect(watched).toEqual([document.body]);
  pageChanges();
  expect(shown).toHaveBeenCalledTimes(2);
});

test.each([
  ["touch the page", () => fireEvent.pointerDown(document.body)],
  ["turn the wheel", () => fireEvent.wheel(document.body)],
  ["press a key", () => fireEvent.keyDown(document.body, { key: "Tab" })],
])("once they %s, the page is theirs, and nothing pulls them back", (_, go) => {
  render(<Trouble says="It didn't work this time." />);
  go();
  pageChanges();
  expect(shown).toHaveBeenCalledTimes(1);
});

test("another message comes into view too, also after they've moved", () => {
  const { rerender, unmount } = render(<Trouble says="It didn't work this time." />);
  fireEvent.pointerDown(document.body);
  rerender(<Trouble says="We can't reach Learnosaur." />);
  expect(shown).toHaveBeenCalledTimes(2);
  unmount();
  expect(watched).toEqual([]);
});
