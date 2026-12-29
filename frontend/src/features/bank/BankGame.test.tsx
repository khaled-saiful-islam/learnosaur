import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { bankGame, CONTENT, openBank } from "../../test/bank";
import { pass } from "../../test/clock";
import { AINA, DANISH } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { fakePhone } from "../../test/phone";
import { sortRight } from "../../test/play";
import { me } from "../../test/server";

/** One game of the bank: look inside, play it, and take it (BANK-5, BANK-6). */

const button = (name: string | RegExp) => screen.findByRole("button", { name });
const says = (words: string) =>
  waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(words);
  });
const SUMS = bankGame("Silly sums", { level: "medium" });
const open = (more: Parameters<typeof openBank>[0] = {}) =>
  openBank({ address: "/bank/game#silly-sums", games: [SUMS], ...more });
/** One in the middle, and one in each nest it's in */
const eggs = () => screen.getAllByTestId("game-egg").length;

test("every question with its answer can be read, and none can be changed", async () => {
  const { saved } = open();
  const title = await screen.findByRole("heading", { level: 1, name: "Silly sums" });
  expect(title).toHaveFocus();
  expect(document.title).toBe("Silly sums | Learnosaur");
  expect(screen.getByText("Maths, Medium, for Year 3")).toBeVisible();
  expect(screen.getByText(/ready-made game/i)).toHaveTextContent(/we've checked/i);
  expect(screen.getByText(/Halves and quarters of a shape/)).toBeVisible();
  const list = within(screen.getByRole("list", { name: "Questions and answers" }));
  expect(list.getAllByRole("listitem")).toHaveLength(CONTENT.items.length);
  expect(list.getAllByRole("listitem")[1]).toHaveTextContent("2Answer: Even2 is what it is.");
  expect(list.queryAllByRole("button")).toEqual([]);
  expect(list.queryAllByRole("link")).toEqual([]);
  for (const name of [/^Delete/, /Change/, /Make it again/])
    expect(screen.queryByRole("button", { name })).toBeNull();
  expect(saved()).toEqual([]);
});

test("Play it plays a round, and nothing is saved", async () => {
  fakePhone();
  const { user, saved, sent } = open();
  await user.click(await button("Play it"));
  expect(window.location.pathname + window.location.hash).toBe("/bank/play#silly-sums");
  await user.click(await button("Play"));
  await sortRight(user, CONTENT);
  expect(await button("Play again")).toBeVisible();
  expect(screen.getByText("This is your own try, so it isn't counted.")).toBeVisible();
  expect(saved()).toEqual([]);
  expect(sent.some(({ route }) => route === "GET /api/bank/silly-sums/round")).toBe(true);
});

test("a try that's stopped leads back to the game", async () => {
  fakePhone();
  const { user } = open({ address: "/bank/play#silly-sums" });
  await user.click(await button(/^(Back|Stop)/));
  expect(await screen.findByRole("heading", { level: 1, name: "Silly sums" })).toBeVisible();
  expect(window.location.pathname).toBe("/bank/game");
});

test("put in a nest, it lies there, and can be taken out again", async () => {
  const { user, saved } = open();
  await user.click(await button("Put in Aina's nest"));
  await says("Silly sums is in Aina's nest.");
  expect(saved()).toEqual([
    { route: "POST /api/bank/silly-sums/copy", body: { child_ids: [AINA.id] } },
  ]);
  expect(eggs()).toBe(2);
  await user.click(await button("Take it out again"));
  await says("Silly sums is out of Aina's nest. It's waiting for a nest on your home page.");
  expect(eggs()).toBe(1);
  // Now it's theirs, so the other nest needs no second copy.
  await user.click(await button("Put in Danish's nest"));
  await says("Silly sums is in Danish's nest.");
  expect(
    saved()
      .slice(1)
      .map(({ route }) => route),
  ).toEqual(["PUT /api/games/my-silly-sums/shares", "PUT /api/games/my-silly-sums/shares"]);
});

test("then their own game is one tap away, to change it", async () => {
  const { user } = open();
  expect(screen.queryByRole("button", { name: "Open your own" })).toBeNull();
  await user.click(await button("Put in Aina's nest"));
  await user.click(await button("Open your own"));
  expect(window.location.pathname + window.location.hash).toBe("/game#my-silly-sums");
  expect(await button("Delete this game")).toBeVisible();
});

test("from their own game, Back leads to the shelf in the bank", async () => {
  const { user } = open({ address: "/bank" });
  await user.click(await screen.findByRole("link", { name: /^Silly sums/ }));
  await user.click(await button("Put in Aina's nest"));
  await user.click(await button("Open your own"));
  expect(await button("Delete this game")).toBeVisible();
  await pass(600);
  await user.click(await button("Back to the Games bank"));
  expect(await screen.findByRole("heading", { level: 1, name: "Games bank" })).toBeVisible();
  expect(await screen.findByRole("link", { name: "You have this one: Silly sums" })).toBeVisible();
});

test("both nests ask about the years first", async () => {
  const { user, saved } = open();
  await user.click(await button("Put in both nests"));
  const question = await screen.findByRole("group", { name: "Put it in both nests?" });
  expect(question).toHaveTextContent("Aina is in Year 3, and Danish is in Year 5.");
  expect(saved()).toEqual([]);
  await user.click(within(question).getByRole("button", { name: "Put in both nests" }));
  await says("Silly sums is in both nests.");
  expect(saved()[0]?.body).toEqual({ child_ids: [AINA.id, DANISH.id] });
});

test("it can be kept without a nest", async () => {
  const { user, saved } = open();
  await user.click(await button("Keep it for later"));
  await says("Silly sums is yours now. It's waiting for a nest on your home page.");
  expect(saved()[0]?.body).toEqual({ child_ids: [] });
  expect(screen.queryByRole("button", { name: "Keep it for later" })).toBeNull();
});

test("one they have already leads to their own", async () => {
  const { user } = open({
    games: [{ ...SUMS, yours: "my-own" }],
    routes: {
      "GET /api/games/my-own": {
        body: { ...SUMS, id: "my-own", shared_with: [], listen: false, content: CONTENT },
      },
    },
  });
  expect(await screen.findByText("You have this one")).toBeVisible();
  expect(screen.queryByRole("button", { name: /^Put in/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Keep it for later" })).toBeNull();
  await user.click(await button("Open your own"));
  expect(window.location.pathname + window.location.hash).toBe("/game#my-own");
});

test("a game that isn't in the bank any more says so, with a way back", async () => {
  const gone = "This game isn't in the Games bank any more. Choose another one.";
  const { user } = open({
    routes: { "GET /api/bank/silly-sums": { status: 404, body: { detail: gone } } },
  });
  expect(await screen.findByText(gone)).toBeVisible();
  await user.click(await button("Back to the Games bank"));
  expect(await screen.findByRole("heading", { level: 1, name: "Games bank" })).toBeVisible();
});

test.each(["/bank/game", "/bank/play"])("%s without a game leads to the bank", async (address) => {
  open({ address });
  expect(await screen.findByRole("heading", { level: 1, name: "Games bank" })).toBeVisible();
});

test.each(["/bank/game#silly-sums", "/bank/play#silly-sums"])(
  "%s is only for parents",
  async (address) => {
    open({ address, routes: { "GET /api/me": me("device") } });
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
    expect(screen.queryByText("Silly sums")).toBeNull();
  },
);

test("they took it in another tab, so this page knows it when they come back", async () => {
  let yours: string | null = null;
  open({
    routes: {
      "GET /api/bank/silly-sums": () => ({ body: { ...SUMS, yours, content: CONTENT } }),
    },
  });
  expect(await button("Put in Danish's nest")).toBeVisible();
  yours = "my-silly-sums";
  lookAgain();
  expect(await screen.findByText("You have this one")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Put in Danish's nest" })).toBeNull();
});

test("a yes that couldn't be saved is said on the page, once, below the question", async () => {
  const { user } = open({
    routes: {
      "POST /api/bank/silly-sums/copy": { status: 500, body: { detail: "Something went wrong." } },
    },
  });
  await user.click(await button("Put in both nests"));
  const question = await screen.findByRole("group", { name: "Put it in both nests?" });
  await user.click(within(question).getByRole("button", { name: "Put in both nests" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  expect(question).toBeVisible();
});
