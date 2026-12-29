import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { onLeave } from "./onLeave";
import { goAcross, goBack, goRight, Link, Redirect, usePath } from "./route";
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

/** The two tabs, and a page without them that the second address may lead to instead */
function Tabs({ second = "tabs" }: { second?: string }) {
  const path = usePath();
  return (
    <>
      <h1>{path}</h1>
      {(path === "/" || second === "tabs") && (
        <div data-door="sky">
          <div data-door="paper">
            <nav data-door="tabs">{path}</nav>
          </div>
        </div>
      )}
      <Link to="/play" go={goRight}>
        Children
      </Link>
    </>
  );
}

test("the tab beside this one comes from its own side, and Back leads to the other side", async () => {
  const scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", scrollTo);
  render(<Tabs />);
  const user = typist();
  await user.click(screen.getByRole("link", { name: "Children" }));
  expect(await at("/play")).toBeVisible();
  await settle();
  act(() => {
    goBack("/");
  });
  expect(await at("/")).toBeVisible();
  await settle();
  act(() => {
    window.history.forward();
  });
  expect(await at("/play")).toBeVisible();
  expect(moves.map(({ way }) => way)).toEqual(["right", "left", "right"]);
  // The page is as good as the same, so it stays where they had it.
  expect(scrollTo).not.toHaveBeenCalled();
});

test("a page without the tabs rises and sinks like any other, also when a tab led there", async () => {
  render(<Tabs second="the child's own page" />);
  const user = typist();
  await user.click(screen.getByRole("link", { name: "Children" }));
  expect(await at("/play")).toBeVisible();
  await settle();
  expect(document.documentElement).toHaveAttribute("data-way", "in");
  act(() => {
    goBack("/");
  });
  expect(await at("/")).toBeVisible();
  expect(moves.at(-1)?.way).toBe("out");
});

test("a tab that needs more room lets the page glide there, and never jump", async () => {
  // Two things follow from what's on the paper: how tall it is, and with it where the nest stands.
  const glides: { part: string | undefined; from: unknown; to: unknown }[] = [];
  const tall: Record<string, Record<string, number>> = {
    "/": { sky: 300, paper: 913 },
    "/play": { sky: 300, paper: 840 },
  };
  Element.prototype.animate = function (this: HTMLElement, steps) {
    const [from, to] = steps as Keyframe[];
    glides.push({ part: this.dataset.door, from: from?.height, to: to?.height });
    return {} as Animation;
  };
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const page = document.querySelector("h1")?.textContent ?? "";
    const height = tall[page]?.[this.dataset.door ?? ""] ?? 0;
    return new DOMRect(0, 0, 0, height);
  });
  render(<Tabs />);
  await typist().click(screen.getByRole("link", { name: "Children" }));
  expect(await at("/play")).toBeVisible();
  await settle();
  // The sky is as high as before, so it has nothing to do.
  expect(glides).toEqual([{ part: "paper", from: "913px", to: "840px" }]);
  Reflect.deleteProperty(Element.prototype, "animate");
});

test("a page that was scrolled glides from where it was, and Back leaves it where it is", async () => {
  // The next tab is shorter, so the browser itself scrolls up as soon as it's there.
  const isAt = { "/": 70, "/play": 4 } as Record<string, number>;
  const y = vi.spyOn(window, "scrollY", "get");
  y.mockImplementation(() => isAt[document.querySelector("h1")?.textContent ?? ""] ?? 0);
  const scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", scrollTo);
  render(<Tabs />);
  await typist().click(screen.getByRole("link", { name: "Children" }));
  expect(await at("/play")).toBeVisible();
  await settle();
  expect(scrollTo.mock.calls).toEqual([[0, 70]]);
  scrollTo.mockClear();
  isAt["/"] = 4;
  act(() => {
    goBack("/");
  });
  expect(await at("/")).toBeVisible();
  await settle();
  expect(scrollTo).not.toHaveBeenCalled();
  y.mockRestore();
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
