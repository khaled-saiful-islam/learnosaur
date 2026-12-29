import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { pass } from "../../test/clock";
import { fakePhone } from "../../test/phone";
import { sortRight } from "../../test/play";
import { SAMPLES } from "../../test/samples";
import { fakeServer, me } from "../../test/server";
import { forgetResults, saveResult } from "../games/results";
import type { SortContent } from "../games/content";
import type { ChildsGame } from "./childsGames";

const content = SAMPLES.find(({ title }) => title === "Rounding nests")?.content as SortContent;
const NESTS: ChildsGame = {
  id: "g1",
  title: "Rounding nests",
  type: "sort",
  subject: "maths",
  level: "medium",
  is_new: true,
  best_stars: null,
};
const homeWith = (...games: ChildsGame[]) => ({
  body: { nickname: "Aina", avatar: "trike", games },
});
const TO_PLAY = { status: 201, body: { ...NESTS, listen: false, content } };
const GONE = { status: 404, body: { detail: "We can't find that game." } };
const NO_INTERNET = { status: 503, body: { detail: "Try again in a minute." } };

const AINAS_TURN = {
  body: { role: "child", child: { id: "a1", nickname: "Aina", avatar: "trike" } },
};
const START = "POST /api/child/games/g1/rounds";
const button = (name: string | RegExp) => screen.findByRole("button", { name });

// Every round has its own number, so a test can say which one it means.
let nextRound = 0;
vi.mock("../../api/newId", () => ({ newId: () => `round-${String(++nextRound)}` }));

beforeEach(() => {
  forgetResults();
  nextRound = 0;
});
afterEach(forgetResults);

type Routes = Parameters<typeof fakeServer>[0];
function open(address: string, routes: Routes = {}) {
  window.history.replaceState(null, "", address);
  fakePhone();
  const sent = fakeServer({
    "GET /api/me": AINAS_TURN,
    "GET /api/child/home": homeWith(NESTS),
    [START]: TO_PLAY,
    "PUT /api/child/rounds/round-1": { body: { stars: 3, best_stars: 3 } },
    ...routes,
  });
  render(<App />);
  return { sent, user: userEvent.setup() };
}

async function playToTheEnd(routes?: Routes) {
  const all = open("/play", routes);
  await all.user.click(await button(/Rounding nests/));
  await all.user.click(await button("Play"));
  await sortRight(all.user, content);
  await button("Play again");
  return all;
}

test("one tap on an egg opens its game, and a second one starts it", async () => {
  const { sent, user } = open("/play");
  await user.click(await button(/Rounding nests/));
  expect(await screen.findByRole("heading", { level: 1, name: "Rounding nests" })).toHaveFocus();
  // The egg they tapped flies here (`ui/move.ts`).
  expect(screen.getByTestId("game-egg").closest("[data-egg]")).toHaveAttribute("data-egg", "g1");
  await user.click(await button("Play"));
  expect(await screen.findByRole("list", { name: "Nests" })).toBeVisible();
  expect(sent).toContainEqual({ route: START, body: { id: "round-1" } });
});

test("finishing saves how many tries each question took", async () => {
  const { sent } = await playToTheEnd();
  const saved = sent.filter(({ route }) => route.startsWith("PUT"));
  expect(saved).toEqual([
    {
      route: "PUT /api/child/rounds/round-1",
      body: { tries: Object.fromEntries(content.items.map(({ id }) => [id, 1])) },
    },
  ]);
});

test("the server's stars are the ones that count", async () => {
  await playToTheEnd({ "PUT /api/child/rounds/round-1": { body: { stars: 2, best_stars: 3 } } });
  expect(await screen.findByRole("img", { name: "2 of 3 stars" })).toBeVisible();
  expect(screen.getByText("Your best is 3 stars.")).toBeVisible();
});

test("playing again is one tap, and it's a new round", async () => {
  const { sent, user } = await playToTheEnd();
  await user.click(await button("Play again"));
  expect(await screen.findByRole("list", { name: "Nests" })).toBeVisible();
  await waitFor(() => {
    expect(sent.filter(({ route }) => route === START).map(({ body }) => body)).toEqual([
      { id: "round-1" },
      { id: "round-2" },
    ]);
  });
});

/** A round of a longer game: some of its eggs, and all the nests */
const roundOf = (from: number) => {
  const items = content.items.filter((_, i) => i % 6 >= from && i % 6 < from + 2);
  return { status: 201, body: { ...TO_PLAY.body, content: { ...content, items }, more: true } };
};
const bodies = (sent: ReturnType<typeof fakeServer>, method: string) =>
  sent.filter(({ route }) => route.startsWith(method)).map(({ body }) => body);
const eachOnce = ({ body }: ReturnType<typeof roundOf>) => ({
  tries: Object.fromEntries(body.content.items.map(({ id }) => [id, 1])),
});

test("a longer game asks other questions the next time", async () => {
  const [first, second] = [roundOf(0), roundOf(2)];
  const { sent, user } = await playToTheEnd({
    [START]: [first, second],
    "PUT /api/child/rounds/round-2": { body: { stars: 3, best_stars: 3 } },
  });
  await user.click(await button("Play again"));
  expect(await screen.findByRole("list", { name: "Nests" })).toBeVisible();
  await sortRight(user, content);
  await button("Play again");
  expect(bodies(sent, "POST")).toEqual([{ id: "round-1" }, { id: "round-2" }]);
  expect(bodies(sent, "PUT")).toEqual([eachOnce(first), eachOnce(second)]);
});

test("a question that the parent has deleted meanwhile isn't asked again, also in a short game", async () => {
  const [gone, ...items] = content.items;
  if (!gone) throw new Error("There are no questions");
  const { sent, user } = await playToTheEnd({
    [START]: [TO_PLAY, { ...TO_PLAY, body: { ...TO_PLAY.body, content: { ...content, items } } }],
    "PUT /api/child/rounds/round-2": { body: { stars: 3, best_stars: 3 } },
  });
  await user.click(await button("Play again"));
  expect(await screen.findByRole("list", { name: "Nests" })).toBeVisible();
  await sortRight(user, { ...content, items });
  await button("Play again");
  expect(bodies(sent, "PUT")[1]).toEqual({
    tries: Object.fromEntries(items.map((it) => [it.id, 1])),
  });
});

test("without internet it asks the same ones again, and they count for the new round", async () => {
  const first = roundOf(0);
  const { sent, user } = await playToTheEnd({
    [START]: [first, NO_INTERNET, roundOf(2)],
    "PUT /api/child/rounds/round-2": [GONE, { body: { stars: 3, best_stars: 3 } }],
  });
  await user.click(await button("Play again"));
  expect(await screen.findByRole("list", { name: "Nests" })).toBeVisible();
  await sortRight(user, content);
  await button("Play again");
  await waitFor(() => {
    expect(bodies(sent, "PUT")).toEqual([eachOnce(first), eachOnce(first), eachOnce(first)]);
  });
  expect(localStorage).toHaveLength(0);
});

test("going home shows what has changed", async () => {
  const { user } = await playToTheEnd({
    "GET /api/child/home": [homeWith(NESTS), homeWith({ ...NESTS, is_new: false, best_stars: 3 })],
  });
  await user.click(await button("Done"));
  expect(await button("Rounding nests, Maths. 3 of 3 stars")).toBeVisible();
  expect(window.location.pathname).toBe("/play");
});

test("without internet the stars wait, and the child is told", async () => {
  await playToTheEnd({ "PUT /api/child/rounds/round-1": NO_INTERNET });
  expect(await screen.findByText("We'll save your stars when the internet is back.")).toBeVisible();
  expect(screen.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
});

test("if their turn ended while they played, the child hears what to do, not about the internet", async () => {
  await playToTheEnd({
    "GET /api/me": [AINAS_TURN, me("device")],
    "PUT /api/child/rounds/round-1": { status: 403, body: { detail: "You can't open this." } },
  });
  expect(await screen.findByText("Enter your PIN again to save your stars.")).toBeVisible();
  expect(screen.queryByText(/internet/)).not.toBeInTheDocument();
});

test("stars that waited for the internet are saved from their home, and show there", async () => {
  const { user } = await playToTheEnd({
    "PUT /api/child/rounds/round-1": [NO_INTERNET, { body: { stars: 3, best_stars: 3 } }],
    "GET /api/child/home": [
      homeWith(NESTS),
      homeWith(NESTS),
      homeWith({ ...NESTS, is_new: false, best_stars: 3 }),
    ],
  });
  await user.click(await button("Done"));
  expect(await button("Rounding nests, Maths. 3 of 3 stars")).toBeVisible();
});

test("a second round that began without internet counts too", async () => {
  const { sent, user } = await playToTheEnd({
    [START]: [TO_PLAY, NO_INTERNET, TO_PLAY],
    "PUT /api/child/rounds/round-2": [GONE, { body: { stars: 3, best_stars: 3 } }],
  });
  await user.click(await button("Play again"));
  await sortRight(user, content);
  await button("Play again");
  await waitFor(() => {
    expect(sent.slice(-4).map(({ route }) => route)).toEqual([
      "PUT /api/child/rounds/round-2",
      "GET /api/me",
      START,
      "PUT /api/child/rounds/round-2",
    ]);
  });
  expect(sent.at(-2)?.body).toEqual({ id: "round-2" });
  expect(localStorage).toHaveLength(0);
});

test("results are forgotten once the family has signed out", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  await saveResult({ childId: "a1", roundId: "round-9", tries: { i1: 1 } });
  expect(JSON.stringify(localStorage)).toContain("round-9");
  window.history.replaceState(null, "", "/play");
  fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  expect(await screen.findByText("Ask your parent to sign in")).toBeVisible();
  await waitFor(() => {
    expect(JSON.stringify(localStorage)).not.toContain("round-9");
  });
});

test("a game taken out while they played can be finished, and is then gone from home", async () => {
  const { user } = await playToTheEnd({ "GET /api/child/home": [homeWith(NESTS), homeWith()] });
  await user.click(await button("Done"));
  expect(await screen.findByText(/Rounding nests isn't in your nest any more/)).toBeVisible();
  expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
});

test("a game taken out while they played can't be played again", async () => {
  const { user } = await playToTheEnd({
    [START]: [TO_PLAY, GONE],
    "GET /api/child/home": [homeWith(NESTS), homeWith()],
  });
  await user.click(await button("Play again"));
  expect(await screen.findByText(/Rounding nests isn't in your nest any more/)).toBeVisible();
});

test("a game that was taken out just before the tap says so too", async () => {
  const { user } = open("/play", {
    [START]: GONE,
    "GET /api/child/home": [homeWith(NESTS), homeWith()],
  });
  await user.click(await button(/Rounding nests/));
  expect(await screen.findByText(/Rounding nests isn't in your nest any more/)).toBeVisible();
});

test("a game that's gone never takes the child further back than their home", async () => {
  // React does everything twice here, as it does while we develop.
  window.history.replaceState(null, "", "/parent");
  window.history.pushState({ inside: true }, "", "/play");
  fakePhone();
  fakeServer({
    "GET /api/me": AINAS_TURN,
    "GET /api/child/home": [homeWith(NESTS), homeWith(NESTS), homeWith()],
    [START]: GONE,
  });
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  await userEvent.setup().click(await button(/Rounding nests/));
  expect(await screen.findByText(/Rounding nests isn't in your nest any more/)).toBeVisible();
  expect(window.location.pathname).toBe("/play");
});

test("hearing late that a game is gone doesn't move a child who already went back", async () => {
  let answer: (reply: typeof GONE) => void = () => undefined;
  window.history.replaceState(null, "", "/parent");
  window.history.pushState(null, "", "/play");
  const { user } = open("/play", { [START]: () => new Promise((reply) => (answer = reply)) });
  // They came here from the page before.
  window.history.replaceState({ inside: true }, "", "/play");
  await user.click(await button(/Rounding nests/));
  await waitFor(() => {
    expect(window.location.pathname).toBe("/play/game");
  });
  act(() => {
    window.history.back();
  });
  expect(await screen.findByText("Tap an egg to play.")).toBeVisible();
  answer(GONE);
  await pass(50);
  expect(window.location.pathname).toBe("/play");
});

test("the address of a game that isn't theirs leads home, with a kind word", async () => {
  open("/play/game#other", { "POST /api/child/games/other/rounds": GONE });
  expect(await screen.findByText("That game isn't in your nest.")).toBeVisible();
  expect(window.location.pathname).toBe("/play");
});

test("no internet at the start can be tried again", async () => {
  const { sent, user } = open("/play", { [START]: [NO_INTERNET, TO_PLAY] });
  await user.click(await button(/Rounding nests/));
  await user.click(await button("Try again"));
  expect(await button("Play")).toBeVisible();
  // The first one may have arrived after all, so it's the same round.
  const rounds = sent.filter(({ route }) => route === START).map(({ body }) => body);
  expect(rounds).toEqual([{ id: "round-1" }, { id: "round-1" }]);
});

test("a child whose turn is over can't go on", async () => {
  const { user } = open("/play", {
    "GET /api/me": [AINAS_TURN, me("device")],
    [START]: { status: 401, body: { detail: "Sign in first." } },
  });
  await user.click(await button(/Rounding nests/));
  expect(await screen.findByRole("heading", { name: "Type your PIN" })).toBeVisible();
});

test.each(["guest", "device"] as const)("a %s can't open a child's game", async (role) => {
  window.history.replaceState(null, "", "/play/game#g1");
  const sent = fakeServer({
    "GET /api/me": me(role),
  });
  render(<App />);
  await waitFor(() => {
    expect(window.location.pathname).toBe("/play");
  });
  await act(async () => Promise.resolve());
  expect(sent.some(({ route }) => route.includes("/child/"))).toBe(false);
});
