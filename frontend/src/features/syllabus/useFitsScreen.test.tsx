import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useFitsScreen } from "./useFitsScreen";

const SCREEN = 768;

function Part() {
  const { part, fits, left } = useFitsScreen<HTMLDivElement>();
  return (
    <div ref={part} data-testid="part">
      {fits ? `held, ${String(left)} free` : "goes by"}
    </div>
  );
}

function show(height: number) {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(height);
  vi.stubGlobal("innerHeight", SCREEN);
  render(<Part />);
  return screen.getByTestId("part");
}

afterEach(() => {
  document.documentElement.style.removeProperty("--bar");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("what fits on the screen is held, and says how much is free", () => {
  expect(show(700)).toHaveTextContent("held, 44 free");
});

test("what's longer than the screen is never held, or its end would be out of reach", () => {
  expect(show(760)).toHaveTextContent("goes by");
});

test("the bar at the bottom covers a part of the screen", () => {
  document.documentElement.style.setProperty("--bar", "80px");
  expect(show(700)).toHaveTextContent("goes by");
});

test("a smaller window is measured again", () => {
  const part = show(700);
  vi.stubGlobal("innerHeight", 600);
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
  expect(part).toHaveTextContent("goes by");
});
