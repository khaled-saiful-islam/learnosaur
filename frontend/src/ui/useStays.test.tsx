import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useStays } from "./useStays";

function Bar() {
  const { bar, stays } = useStays<HTMLDivElement>();
  return (
    <div ref={bar} style={{ position: stays ? "sticky" : "relative" }}>
      <svg data-edge />
      {stays ? "stays" : "at the end"}
    </div>
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("a bar stays in sight only while it leaves most of the screen free", () => {
  let height = 118;
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => height);
  vi.stubGlobal("innerHeight", 640);
  render(<Bar />);
  expect(screen.getByText("stays")).toBeVisible();
  // Someone makes the text twice as large.
  height = 414;
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
  expect(screen.getByText("at the end")).toBeVisible();
  height = 118;
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
  expect(screen.getByText("stays")).toBeVisible();
});

test("the page knows how much a held bar covers, with the curve above it", () => {
  const covered = () => document.documentElement.style.getPropertyValue("--bar");
  let height = 88;
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => height);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 390, 34));
  vi.stubGlobal("innerHeight", 640);
  const { unmount } = render(<Bar />);
  expect(covered()).toBe("122px");
  // Alone it would be a third of the screen, but not with its curve.
  height = 200;
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
  expect(screen.getByText("at the end")).toBeVisible();
  expect(covered()).toBe("0px");
  unmount();
  expect(covered()).toBe("");
});
