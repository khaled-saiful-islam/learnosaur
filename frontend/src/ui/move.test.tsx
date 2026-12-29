import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { onLeave } from "./onLeave";
import { goAcross, goBack, Link, Redirect, usePath } from "./route";
import * as stillness from "./stillness";

/** Each time the page moved: which way, and which egg flew along, before and after. */
let moves: { way: string | undefined; from: string | null; to: string | null }[];
let finishes: (() => void)[];

const flying = () =>
  [...document.querySelectorAll<HTMLElement>("[data-egg]")].find(
    (egg) => egg.style.getPropertyValue("view-transition-name") === "egg",
  )?.textContent ?? null;

beforeEach(() => {
  moves = [];
  finishes = [];
  window.history.replaceState(null, "", "/");
  vi.spyOn(stillness, "prefersStillness").mockReturnValue(false);
  vi.stubGlobal("CSS", { escape: (text: string) => text });
  Object.assign(document, {
    startViewTransition: (change: () => Promise<void>) => {
      const move = {
        way: document.documentElement.dataset.way,
        from: flying(),
        to: null as string | null,
      };
      moves.push(move);
      const changed = Promise.resolve()
        .then(change)
        .then(() => {
          move.to = flying();
        });
      const finished = Promise.all([
        changed,
        new Promise<void>((resolve) => finishes.push(resolve)),
      ]);
      return { ready: changed, finished, updateCallbackDone: changed };
    },
  });
});
afterEach(() => {
  Reflect.deleteProperty(document, "startViewTransition");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Pages() {
  const path = usePath();
  if (path === "/old") return <Redirect to="/game" />;
  return (
    <>
      <h1>{path}</h1>
      <span data-egg="g1">egg on {path}</span>
      <Link to="/game#g1">In</Link>
      <Link to="/old">Moved</Link>
    </>
  );
}
const open = () => {
  render(<Pages />);
  return typist();
};
const typist = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const settle = () => act(() => vi.advanceTimersByTimeAsync(20));
const at = (path: string) => screen.findByRole("heading", { name: path });

test("a page further in rises, and the game's egg flies along", async () => {
  const user = open();
  await user.click(screen.getByRole("link", { name: "In" }));
  expect(await at("/game")).toBeVisible();
  await settle();
  expect(moves).toEqual([{ way: "in", from: "egg on /", to: "egg on /game" }]);
  finishes.forEach((finish) => {
    finish();
  });
  await settle();
  // Nothing is left behind, or the next page would move the wrong way.
  expect(document.documentElement).not.toHaveAttribute("data-way");
  expect(flying()).toBeNull();
});

test("going back sinks, and brings the egg back to its place", async () => {
  const user = open();
  await user.click(screen.getByRole("link", { name: "In" }));
  await at("/game");
  await settle();
  act(() => {
    goBack("/");
  });
  expect(await at("/")).toBeVisible();
  await settle();
  expect(moves.at(-1)).toEqual({ way: "out", from: "egg on /game", to: "egg on /" });
});

test("someone who came from outside also goes out", async () => {
  window.history.replaceState(null, "", "/game#g1");
  open();
  act(() => {
    goBack("/");
  });
  expect(await at("/")).toBeVisible();
  expect(moves.map(({ way }) => way)).toEqual(["out"]);
});

test("a page that sends people on is one movement, not two", async () => {
  const user = open();
  await user.click(screen.getByRole("link", { name: "Moved" }));
  expect(await at("/game")).toBeVisible();
  expect(moves).toHaveLength(1);
});

test("another view of the same page doesn't move", () => {
  open();
  act(() => {
    goAcross("/?year=4");
  });
  expect(moves).toHaveLength(0);
});

test("whoever asked for less movement gets none, and the page changes just the same", async () => {
  vi.spyOn(stillness, "prefersStillness").mockReturnValue(true);
  const user = open();
  await user.click(screen.getByRole("link", { name: "In" }));
  expect(await at("/game")).toBeVisible();
  expect(moves).toHaveLength(0);
});

test("a slow page isn't waited for longer than a moment", async () => {
  function Slow() {
    return usePath() === "/" ? <Link to="/slow">Slow</Link> : <p>Opening…</p>;
  }
  render(<Slow />);
  const user = typist();
  await user.click(screen.getByRole("link", { name: "Slow" }));
  await act(() => vi.advanceTimersByTimeAsync(400));
  finishes.forEach((finish) => {
    finish();
  });
  await act(() => vi.advanceTimersByTimeAsync(10));
  expect(screen.getByText("Opening…")).toBeVisible();
  expect(document.documentElement).not.toHaveAttribute("data-way");
});

test("someone who leaves has left at once, before the page moves", () => {
  // A movement that never gets its turn, as on a very busy device
  Object.assign(document, {
    startViewTransition: () => ({ ready: Promise.resolve(), finished: new Promise(() => null) }),
  });
  render(<Pages />);
  const left = vi.fn();
  const stop = onLeave(left);
  fireEvent.click(screen.getByRole("link", { name: "In" }));
  expect(left).toHaveBeenCalledTimes(1);
  stop();
  fireEvent.click(screen.getByRole("link", { name: "Moved" }));
  expect(left).toHaveBeenCalledTimes(1);
});
