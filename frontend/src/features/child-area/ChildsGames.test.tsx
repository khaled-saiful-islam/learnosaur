import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { App } from "../../App";
import { fakeServer, me } from "../../test/server";
import type { ChildsGame } from "./childsGames";

const NESTS: ChildsGame = {
  id: "g1",
  title: "Rounding nests",
  type: "sort",
  subject: "maths",
  level: "medium",
  is_new: true,
  best_stars: null,
};
const TWINS: ChildsGame = {
  ...NESTS,
  id: "g2",
  title: "Times table twins",
  type: "match",
  is_new: false,
  best_stars: 2,
};
const SLIP: ChildsGame = {
  ...TWINS,
  id: "g3",
  title: "Find the slip",
  type: "spot",
  best_stars: 3,
};

const homeWith = (...games: ChildsGame[]) => ({
  body: { nickname: "Aina", avatar: "trike", games },
});

/** A game that never comes. It's enough to see that its page has opened. */
const NEVER = { status: 503, body: { detail: "Try again in a minute." } };

function openHome(...games: ChildsGame[]) {
  window.history.replaceState(null, "", "/play");
  const sent = fakeServer({
    "GET /api/me": me("child"),
    "GET /api/child/home": homeWith(...games),
    "POST /api/child/games/*": NEVER,
  });
  render(<App />);
  return { sent, user: userEvent.setup() };
}

const eggOf = (button: HTMLElement) => within(button).getByTestId("game-egg").dataset.state;

test("each game is an egg: whole when new, cracked when played, hatched with three stars", async () => {
  openHome(NESTS, TWINS, SLIP);
  const fresh = await screen.findByRole("button", { name: "Rounding nests, Maths. New" });
  expect(eggOf(fresh)).toBe("whole");
  const played = screen.getByRole("button", { name: "Times table twins, Maths. 2 of 3 stars" });
  expect(eggOf(played)).toBe("cracked");
  const perfect = screen.getByRole("button", { name: "Find the slip, Maths. 3 of 3 stars" });
  expect(eggOf(perfect)).toBe("hatched");
});

const page = () => screen.findByRole("heading", { name: "Hi Aina!" });
const onThePath = () => screen.queryAllByRole("listitem");
const titles = () => onThePath().map((it) => it.querySelector("b")?.textContent);
/** Games the child has played, with two stars each. They're called Game 1, Game 2 and so on. */
const many = (count: number, change: Partial<ChildsGame> = {}) =>
  Array.from({ length: count }, (_, i) => {
    const number = String(i + 1);
    return { ...TWINS, id: `many${number}`, title: `Game ${number}`, ...change };
  });

test("the next game stands apart, and the others on the path stay in the server's order", async () => {
  openHome(NESTS, SLIP, TWINS);
  await page();
  expect(within(screen.getByTestId("next-game")).getByRole("button")).toHaveAccessibleName(
    "Rounding nests, Maths. New",
  );
  expect(titles()).toEqual(["Find the slip", "Times table twins"]);
});

test.each([
  ["New", [NESTS, TWINS]],
  ["One more star to get", [SLIP, TWINS]],
  ["Two more stars to get", [TWINS, { ...TWINS, id: "g4", best_stars: 1 }]],
  ["Play it again", [SLIP]],
])("it says why a game is next: %s", async (why, games) => {
  openHome(...games);
  await page();
  const next = screen.getByTestId("next-game");
  expect(within(next).getByText(why)).toBeVisible();
  expect(within(next).getByText("Play")).toBeVisible();
});

test("one game has no path", async () => {
  openHome(NESTS);
  await page();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "More games" })).not.toBeInTheDocument();
});

/** Sooner, it would be a double tap. */
const slowly = () => act(() => vi.advanceTimersByTimeAsync(550));

test("a double tap on the arrow goes one page further, so no egg is passed by", async () => {
  const { user } = openHome(...many(20));
  await page();
  await user.dblClick(screen.getByRole("button", { name: "More games" }));
  expect(screen.getByText("Games 6 to 10 of 19")).toBeInTheDocument();
  await slowly();
  await user.click(screen.getByRole("button", { name: "More games" }));
  expect(screen.getByText("Games 11 to 15 of 19")).toBeInTheDocument();
});

test("a long path has pages, and arrows only where it goes on", async () => {
  const { user } = openHome(...many(20));
  await page();
  // One of them is the next game. The others are shared out evenly: 5, 5, 5 and 4.
  expect(titles()).toEqual(["Game 2", "Game 3", "Game 4", "Game 5", "Game 6"]);
  expect(screen.getByText("Games 1 to 5 of 19")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Games before these" })).not.toBeInTheDocument();
  for (let i = 0; i < 3; i++) {
    await user.click(screen.getByRole("button", { name: "More games" }));
    await slowly();
  }
  expect(titles()).toEqual(["Game 17", "Game 18", "Game 19", "Game 20"]);
  expect(screen.getByText("Games 16 to 19 of 19")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "More games" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Games before these" }));
  expect(titles()).toHaveLength(5);
});

test("the keyboard goes on from the first egg when the arrow it pressed is gone", async () => {
  const { user } = openHome(...many(9));
  await page();
  screen.getByRole("button", { name: "More games" }).focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: /^Game 6,/ })).toHaveFocus();
});

test("an arrow that's still there keeps the keyboard", async () => {
  const { user } = openHome(...many(20));
  await page();
  screen.getByRole("button", { name: "More games" }).focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "More games" })).toHaveFocus();
});

test("who comes back from a game further along the path is there again", async () => {
  const games = many(20);
  const { user } = openHome(...games);
  await page();
  await user.click(screen.getByRole("button", { name: "More games" }));
  await user.click(screen.getByRole("button", { name: /^Game 9,/ }));
  expect(window.location.hash).toBe("#many9");
  await user.click(await screen.findByRole("button", { name: "Back" }));
  await page();
  expect(titles()).toContain("Game 9");
});

/** A sign with a number. On a short phone only a screen reader gets its word. */
const sign = (words: string) =>
  screen.findByText((_, it) => it?.tagName === "P" && it.textContent === words);

test("each finished game lives on as a small dinosaur, eight at most", async () => {
  openHome(NESTS, SLIP, { ...SLIP, id: "g4" });
  await page();
  expect(screen.getAllByTestId("baby")).toHaveLength(2);
  expect(await sign("2 hatched")).toBeVisible();
});

test("more than eight are counted, but not all drawn", async () => {
  openHome(...many(12, { best_stars: 3 }));
  await page();
  expect(screen.getAllByTestId("baby")).toHaveLength(8);
  expect(await sign("12 hatched")).toBeVisible();
});

test("without three stars nothing has hatched, and nobody says so", async () => {
  openHome(NESTS, TWINS);
  await page();
  expect(screen.queryByTestId("baby")).not.toBeInTheDocument();
  expect(screen.queryByText(/hatched/)).not.toBeInTheDocument();
});

test("the dinosaur looks at the egg someone points at", async () => {
  const { user } = openHome(NESTS, TWINS);
  await page();
  const dinosaur = screen.getByTestId("dinosaur");
  expect(dinosaur).not.toHaveAttribute("data-looks");
  await user.hover(screen.getByRole("button", { name: /Times table twins/ }));
  expect(dinosaur).toHaveAttribute("data-looks", "true");
  await user.unhover(screen.getByRole("button", { name: /Times table twins/ }));
  expect(dinosaur).not.toHaveAttribute("data-looks");
});

test("every egg can fly to its game's page, and back", async () => {
  openHome(NESTS, TWINS, SLIP);
  await page();
  for (const { id, title } of [NESTS, TWINS, SLIP]) {
    const egg = screen.getByRole("button", { name: new RegExp(title) });
    expect(within(egg).getByTestId("game-egg").parentElement).toHaveAttribute("data-egg", id);
  }
});

test.each([
  ["5 stars", [NESTS, TWINS, SLIP]],
  ["1 star", [{ ...TWINS, best_stars: 1 }]],
])("a child sees all their stars together: %s", async (total, games) => {
  openHome(...games);
  expect(await sign(total)).toBeVisible();
});

test("a child without stars isn't told they have none", async () => {
  openHome(NESTS);
  expect(await screen.findByText("Tap an egg to play.")).toBeVisible();
  expect(screen.queryByText(/\d star/)).not.toBeInTheDocument();
});

test("a child without games isn't asked to tap an egg", async () => {
  openHome();
  expect(await screen.findByText(/No games yet/)).toBeVisible();
  expect(screen.queryByText("Tap an egg to play.")).not.toBeInTheDocument();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
});
