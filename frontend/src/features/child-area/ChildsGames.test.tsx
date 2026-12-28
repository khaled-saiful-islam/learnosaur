import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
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

function openHome(...games: ChildsGame[]) {
  window.history.replaceState(null, "", "/play");
  const sent = fakeServer({
    "GET /api/me": me("child"),
    "GET /api/child/home": homeWith(...games),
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

test("games stay in the server's order, with the new ones first", async () => {
  openHome(NESTS, TWINS, SLIP);
  await screen.findByText("Tap an egg to play.");
  const names = screen.getAllByRole("listitem").map((it) => it.querySelector("b")?.textContent);
  expect(names).toEqual(["Rounding nests", "Times table twins", "Find the slip"]);
});

test.each([
  ["5 stars", [NESTS, TWINS, SLIP]],
  ["1 star", [{ ...TWINS, best_stars: 1 }]],
])("a child sees all their stars together: %s", async (total, games) => {
  openHome(...games);
  expect(await screen.findByText(total)).toBeVisible();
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
});
