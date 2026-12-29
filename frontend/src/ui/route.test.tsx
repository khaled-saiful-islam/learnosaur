import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { goTo, Link, Redirect, usePath } from "./route";

const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
afterEach(() => {
  window.scrollY = 0;
  Reflect.deleteProperty(document.documentElement, "scrollHeight");
});

const Path = () => <p>{usePath()}</p>;

test("a link changes the page without loading it again, and Back returns", async () => {
  render(
    <>
      <Path />
      <Link to="/next">Next</Link>
    </>,
  );
  await userEvent.setup().click(screen.getByRole("link", { name: "Next" }));
  expect(screen.getByText("/next")).toBeInTheDocument();
  act(() => {
    window.history.replaceState(null, "", "/");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(screen.getByText("/")).toBeInTheDocument();
});

test("a link opened in a new tab is left to the browser", async () => {
  render(
    <>
      <Path />
      <Link to="/next">Next</Link>
    </>,
  );
  const user = userEvent.setup();
  await user.keyboard("{Meta>}");
  await user.click(screen.getByRole("link", { name: "Next" }));
  expect(screen.getByText("/")).toBeInTheDocument();
});

/** The page is this high, and the screen is 700. */
const pageOf = (height: number) => {
  Object.defineProperty(document.documentElement, "scrollHeight", {
    configurable: true,
    value: height,
  });
};
async function thereAndBack(at: number) {
  vi.stubGlobal("scrollTo", (_: number, y: number) => {
    window.scrollY = y;
  });
  vi.stubGlobal("innerHeight", 700);
  window.scrollY = at;
  render(
    <>
      <Path />
      <Link to="/next">Next</Link>
    </>,
  );
  await userEvent.setup().click(screen.getByRole("link", { name: "Next" }));
  expect(window.scrollY).toBe(0);
  await act(async () => {
    window.history.back();
    await vi.advanceTimersByTimeAsync(5);
  });
}

test("Back returns to the same spot, also if the page grows only when its games are there", async () => {
  pageOf(2_000);
  await thereAndBack(900);
  expect(window.scrollY).toBe(900);

  // It was high for a moment, and then short until its games were there.
  window.scrollY = 0;
  await later(100);
  expect(window.scrollY).toBe(900);

  cleanup();
  await later(3_000);
  pageOf(700);
  await thereAndBack(900);
  expect(window.scrollY).toBe(0);
  pageOf(1_650);
  await later(100);
  expect(window.scrollY).toBe(900);
});

test("a page that finds the place itself isn't moved, or two would decide", async () => {
  pageOf(2_000);
  const scrollTo = vi.fn();
  window.scrollY = 900;
  render(<Path />);
  act(() => {
    goTo("/next", { keepPlace: false });
  });
  vi.stubGlobal("scrollTo", scrollTo);
  await act(async () => {
    window.history.back();
    await vi.advanceTimersByTimeAsync(5);
  });
  window.scrollY = 40;
  await later(3_000);
  expect(scrollTo).not.toHaveBeenCalled();
});

test("also if the games take long to come, but not for ever", async () => {
  pageOf(700);
  await thereAndBack(900);
  await later(5_000);
  pageOf(2_000);
  await later(100);
  expect(window.scrollY).toBe(900);

  cleanup();
  await later(3_000);
  pageOf(700);
  await thereAndBack(900);
  await later(11_000);
  pageOf(2_000);
  await later(100);
  expect(window.scrollY).toBe(0);
});

test("a page that's been full for a moment is left alone", async () => {
  pageOf(2_000);
  await thereAndBack(900);
  await later(2_500);
  window.scrollY = 940; // The browser made room for something above.
  await later(500);
  expect(window.scrollY).toBe(940);
});

/** A message in the page, this far from its top */
function News({ top, words }: { top: number; words: string }) {
  const stand = (it: HTMLParagraphElement | null) => {
    if (it) it.getBoundingClientRect = () => new DOMRect(0, top - window.scrollY, 300, 50);
  };
  return (
    <p data-news ref={stand}>
      {words}
    </p>
  );
}

test.each([
  ["above the screen", 100, "Gone.", 84],
  ["below it", 1_700, "Gone.", 1_066],
  ["on it", 1_000, "Gone.", 900],
  ["not there", 100, "", 900],
])("a message is always in sight: %s", async (_, top, words, y) => {
  render(<News top={top} words={words} />);
  pageOf(2_500);
  await thereAndBack(900);
  expect(window.scrollY).toBe(y);
});

test("whoever scrolls before that stays where they are", async () => {
  pageOf(700);
  await thereAndBack(900);
  window.dispatchEvent(new Event("wheel"));
  pageOf(2_000);
  await later(300);
  expect(window.scrollY).toBe(0);
});

test("a redirect takes the place of the page it left, so Back doesn't get stuck", () => {
  const before = window.history.length;
  render(
    <>
      <Path />
      <Redirect to="/start" />
    </>,
  );
  expect(screen.getByText("/start")).toBeInTheDocument();
  expect(window.history.length).toBe(before);
});
