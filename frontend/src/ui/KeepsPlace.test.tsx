import { render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { KeepsPlace } from "./KeepsPlace";

const LINE = "The line in the middle";
const page = (when: boolean) => (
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
  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: () => (isLine ? line : document.body),
  });
  vi.spyOn(line, "getBoundingClientRect")
    .mockReturnValueOnce(new DOMRect(0, 400))
    .mockReturnValue(new DOMRect(0, 440));
  rerender(page(after));
  return scrollBy.mock.calls;
}
type Growing = { scrolled: number; before?: boolean; after?: boolean; isLine?: boolean };

afterEach(() => {
  Reflect.deleteProperty(document, "elementFromPoint");
});

test("the line being read stays where it is when something arrives", () => {
  expect(grow({ scrolled: 900 })).toEqual([[0, 40]]);
});

test("nothing scrolls at the top, without an arrival, or where there's no line", () => {
  expect(grow({ scrolled: 0 })).toEqual([]);
  document.body.replaceChildren();
  expect(grow({ scrolled: 900, before: true })).toEqual([]);
  document.body.replaceChildren();
  expect(grow({ scrolled: 900, isLine: false })).toEqual([]);
});
