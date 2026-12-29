import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { KeepsPlace } from "./KeepsPlace";

const LINE = "The line in the middle";
const page = (when: unknown) => (
  <KeepsPlace when={when}>
    <p>{LINE}</p>
  </KeepsPlace>
);

/** The page grows by 40 pixels above the line. Says how far the page then scrolls. */
function grow({ scrolled, before = false, after = true, isLine = true }: Growing) {
  const scrollBy = vi.fn();
  vi.stubGlobal("scrollBy", scrollBy);
  vi.stubGlobal("scrollY", scrolled);
  const { rerender } = render(page(before));
  const line = screen.getByText(LINE);
  document.elementFromPoint = () => (isLine ? line : document.body);
  vi.spyOn(line, "getBoundingClientRect")
    .mockReturnValueOnce(new DOMRect(0, 400))
    .mockReturnValue(new DOMRect(0, 440));
  rerender(page(after));
  return scrollBy.mock.calls;
}
type Growing = { scrolled: number; before?: unknown; after?: unknown; isLine?: boolean };

test("the line being read stays where it is when something arrives", () => {
  expect(grow({ scrolled: 900 })).toEqual([[0, 40]]);
});

test("at the top too, if they've read here before and something newer arrives", () => {
  expect(grow({ scrolled: 0, before: "old", after: "new" })).toEqual([[0, 40]]);
});

test("a line that's gone says nothing about the place", () => {
  const scrollBy = vi.fn();
  vi.stubGlobal("scrollBy", scrollBy);
  vi.stubGlobal("scrollY", 900);
  const lines = (when: string, ...words: string[]) => (
    <KeepsPlace when={when}>
      {words.map((each) => (
        <p key={each}>{each}</p>
      ))}
    </KeepsPlace>
  );
  const { rerender } = render(lines("old", "Gone", "Stays"));
  const [gone, stays] = [screen.getByText("Gone"), screen.getByText("Stays")];
  const found = [gone, stays];
  document.elementFromPoint = () => found.shift() ?? null;
  vi.spyOn(gone, "getBoundingClientRect").mockReturnValueOnce(new DOMRect(0, 400));
  vi.spyOn(stays, "getBoundingClientRect")
    .mockReturnValueOnce(new DOMRect(0, 460))
    .mockReturnValue(new DOMRect(0, 420));
  rerender(lines("new", "Stays"));
  expect(scrollBy.mock.calls).toEqual([[0, -40]]);
});

test("nothing scrolls at the top, without an arrival, or where there's no line", () => {
  expect(grow({ scrolled: 0 })).toEqual([]);
  document.body.replaceChildren();
  expect(grow({ scrolled: 900, before: true })).toEqual([]);
  document.body.replaceChildren();
  expect(grow({ scrolled: 900, isLine: false })).toEqual([]);
});
