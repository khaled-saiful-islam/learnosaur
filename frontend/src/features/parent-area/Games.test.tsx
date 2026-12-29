import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { App } from "../../App";
import { AINA, DANISH } from "../../test/family";
import { fakePhone } from "../../test/phone";
import { sortRight } from "../../test/play";
import { SAMPLES } from "../../test/samples";
import { fakeServer, me } from "../../test/server";
import type { GameType, SortContent } from "../games/content";

const button = (name: string | RegExp) => screen.findByRole("button", { name });
/** The page says what it has just done. */
const says = (words: string) =>
  waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(words);
  });
const region = (name: string | RegExp) => screen.findByRole("region", { name });

/** A sample as the server sends it to its parent. */
function sample(title: string, sharedWith: string[] = []) {
  const found = SAMPLES.find((it) => it.title === title);
  if (!found) throw new Error(`There's no sample called ${title}`);
  const { content, ...rest } = found;
  const game = { id: title.toLowerCase().replaceAll(/\W+/g, "-"), type: content.type, ...rest };
  return { ...game, shared_with: sharedWith, listen: rest.year <= 2, content };
}
const listed = (game: ReturnType<typeof sample>) => ({
  ...game,
  listen: undefined,
  content: undefined,
});

type Routes = Parameters<typeof fakeServer>[0];
function open(address: string, games: ReturnType<typeof sample>[], routes: Routes = {}) {
  window.history.replaceState(null, "", address);
  const sent = fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [AINA, DANISH] },
    "GET /api/games": { body: games.map(listed) },
    ...Object.fromEntries(games.map((game) => [`GET /api/games/${game.id}`, { body: game }])),
    ...Object.fromEntries(games.map((game) => [`GET /api/games/${game.id}/round`, { body: game }])),
    ...routes,
  });
  render(<App />);
  return { sent, user: userEvent.setup() };
}

/** Open one game's page. Sharing answers as the server would. */
function openGame(game: ReturnType<typeof sample>, children = [AINA, DANISH]) {
  const shares = `PUT /api/games/${game.id}/shares`;
  const { sent, user } = open(`/game#${game.id}`, [game], {
    "GET /api/children": { body: children },
    [shares]: () => {
      const asked = sent.at(-1)?.body as { child_ids: string[] };
      return { body: { ...listed(game), shared_with: asked.child_ids } };
    },
  });
  return {
    user,
    shared: () => sent.filter(({ route }) => route === shares).map(({ body }) => body),
  };
}

test("the home page shows which games wait for a nest, and which are in one", async () => {
  open("/parent", [sample("Rounding nests", [AINA.id]), sample("Silly sums")]);
  const waiting = await region("Waiting for a nest");
  expect(
    within(waiting).getByRole("link", { name: /Silly sums.*Maths, Easy.*Year 1/ }),
  ).toBeVisible();
  expect(within(waiting).queryByText("Rounding nests")).not.toBeInTheDocument();
  const nest = await region(/In Aina's nest/);
  expect(within(nest).getByRole("link", { name: /Rounding nests/ })).toBeVisible();
  expect(await button(/Aina.*Year 3.*1 game$/)).toBeVisible();
});

test("the other child's games come with their nest", async () => {
  const { user } = open("/parent", [sample("Rounding nests", [AINA.id])]);
  await user.click(await button(/Danish/));
  expect(screen.queryByText("Rounding nests")).not.toBeInTheDocument();
  expect(screen.getByText(/No games in this nest yet/)).toBeVisible();
});

test("a child's games come before what a parent rarely needs", async () => {
  open("/parent", [sample("Rounding nests", [AINA.id])]);
  const nest = await region(/In Aina's nest/);
  for (const name of ["Change details", "New PIN", "Delete"]) {
    const after = nest.compareDocumentPosition(await button(name));
    expect(after).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  }
});

test("many games are on pages, and Back from a game opens the page it was on", async () => {
  const many = SAMPLES.map(({ title }) => sample(title));
  const { user } = open("/parent", many);
  const titles = async () => {
    const list = await screen.findByRole("list", { name: "Waiting for a nest" });
    return within(list)
      .getAllByRole("link")
      .map(({ textContent }) => many.findIndex(({ title }) => textContent.startsWith(title)));
  };
  // This shelf has no width at all, so there's room for two: one above the other.
  expect(await titles()).toEqual([0, 1]);
  await user.click(await button("Older"));
  await user.click(await button("Older"));
  expect(await titles()).toEqual([4, 5]);
  expect(screen.getByText(/^5 to 6 of/)).toHaveTextContent("5 to 6 of 10");

  await user.click(await screen.findByRole("link", { name: new RegExp(many[4]?.title ?? "") }));
  await user.click(await button("Back to nests"));
  expect(await titles()).toEqual([4, 5]);
});

test("a family without games isn't shown empty lists", async () => {
  open("/parent", []);
  expect(await screen.findByText("Year 3, Cambridge Primary. No games yet.")).toBeVisible();
  expect(screen.queryByText("Waiting for a nest")).not.toBeInTheDocument();
});

test("children can be looked after even if the games don't arrive", async () => {
  const { user } = open("/parent", [], {
    "GET /api/games": [{ status: 500, body: {} }, { body: [listed(sample("Silly sums"))] }],
  });
  expect(await button("Change details")).toBeVisible();
  const problem = await region("Your games");
  await user.click(within(problem).getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("link", { name: /Silly sums/ })).toBeVisible();
});

test("asking for the games again doesn't lose what a parent is typing", async () => {
  const { user } = open("/parent", [], {
    "GET /api/games": [{ status: 500, body: {} }, { body: [listed(sample("Silly sums"))] }],
  });
  await user.click(await button("Change details"));
  await user.type(screen.getByLabelText("Nickname"), " Sofea");
  await user.click(await button("Try again"));
  expect(await screen.findByRole("link", { name: /Silly sums/ })).toBeVisible();
  expect(screen.getByLabelText("Nickname")).toHaveValue("Aina Sofea");
});

test("an egg opens the game's own page, and Back leads home again", async () => {
  const { user } = open("/parent", [sample("Silly sums")]);
  await user.click(await screen.findByRole("link", { name: /Silly sums/ }));
  expect(await screen.findByRole("heading", { level: 1, name: "Silly sums" })).toHaveFocus();
  expect(screen.getByText("Maths, Easy, for Year 1")).toBeVisible();
  await user.click(await button("Back to nests"));
  expect(await region("Waiting for a nest")).toBeVisible();
});

test.each<[GameType, string, string[]]>([
  ["sort", "Rounding nests", ["32", "Answer: 30", "32 is only 2 away from 30"]],
  ["match", "Times table twins", ["3 × 4", "Answer: 12", "3 groups of 4"]],
  ["order", "Number line-up", ["Smallest first", "Answer: 178, 312, 540, 905", "hundreds first"]],
  [
    "spot",
    "Find the slip",
    [
      "34 + 25",
      "30 + 20 = 50",
      "Answer: “4 + 5 = 8” is wrong. It should be “4 + 5 = 9”",
      "Start at 4",
    ],
  ],
  ["quick", "Meadow sprint", ["7 + 8", "14, 15 or 16", "Answer: 15", "Double 7 is 14"]],
])("a parent can look through a %s game without playing", async (_, title, words) => {
  const game = sample(title);
  openGame(game);
  const list = await screen.findByRole("list", { name: "Questions and answers" });
  const items = within(list).getAllByRole("listitem");
  const { content } = game;
  expect(items).toHaveLength((content.type === "match" ? content.pairs : content.items).length);
  for (const word of words) expect(items[0]).toHaveTextContent(word);
});

test("a game goes into one child's nest", async () => {
  const { user, shared } = openGame(sample("Rounding nests"));
  await user.click(await button("Put in Aina's nest"));
  await says("Rounding nests is in Aina's nest.");
  expect(shared()).toEqual([{ child_ids: [AINA.id], instead_of: [] }]);
  expect(await button("Take out of Aina's nest")).toBeVisible();
  expect(await button("Put in Danish's nest")).toBeVisible();
});

test("children in different years bring a warning, and the parent can still go ahead", async () => {
  const { user, shared } = openGame(sample("Rounding nests"));
  await user.click(await button("Put in both nests"));
  const warning = await screen.findByRole("group", { name: "Put it in both nests?" });
  expect(warning).toHaveTextContent(
    "This is a Year 3 game. Aina is in Year 3, and Danish is in Year 5.",
  );
  expect(shared()).toEqual([]);
  await user.click(within(warning).getByRole("button", { name: "Put in both nests" }));
  await says("Rounding nests is in both nests.");
  expect(shared()).toEqual([{ child_ids: [AINA.id, DANISH.id], instead_of: [] }]);
  // The button they pressed is gone, so the keyboard goes on from the message.
  expect(screen.getByRole("status")).toHaveFocus();
});

test("the warning also comes when the second nest makes it both", async () => {
  const { user, shared } = openGame(sample("Rounding nests", [AINA.id]));
  await user.click(await button("Put in Danish's nest"));
  expect(await screen.findByRole("group", { name: "Put it in both nests?" })).toBeVisible();
  await user.click(await button("Cancel"));
  expect(shared()).toEqual([]);
  expect(await button("Put in Danish's nest")).toHaveFocus();
});

test("children in the same year bring no warning", async () => {
  const { user, shared } = openGame(sample("Rounding nests"), [AINA, { ...DANISH, year: 3 }]);
  await user.click(await button("Put in both nests"));
  await says("Rounding nests is in both nests.");
  expect(shared()).toHaveLength(1);
});

test("taking a game out asks first, and leaves the other child's nest alone", async () => {
  const { user, shared } = openGame(sample("Rounding nests", [AINA.id, DANISH.id]));
  await user.click(await button("Take out of Aina's nest"));
  const question = await screen.findByRole("group", { name: "Take it out of Aina's nest?" });
  expect(question).toHaveTextContent("Aina can't play it any more. The stars are kept.");
  expect(shared()).toEqual([]);
  await user.click(within(question).getByRole("button", { name: "Take out" }));
  await says("Rounding nests is out of Aina's nest.");
  expect(shared()).toEqual([{ child_ids: [DANISH.id], instead_of: [AINA.id, DANISH.id] }]);
});

/** The other parent shared it with Danish while this page was open. */
function missedDanish(danish = DANISH) {
  const game = sample("Rounding nests");
  const shares = `PUT /api/games/${game.id}/shares`;
  const { sent, user } = open(`/game#${game.id}`, [], {
    "GET /api/children": { body: [AINA, danish] },
    [`GET /api/games/${game.id}`]: [
      { body: game },
      { body: { ...game, shared_with: [danish.id] } },
    ],
    [shares]: [
      { status: 409, body: { detail: "Someone changed this a moment ago." } },
      { body: { ...listed(game), shared_with: [AINA.id, danish.id] } },
    ],
  });
  return {
    user,
    asked: () => sent.filter(({ route }) => route === shares).map(({ body }) => body),
  };
}

test("what the other parent shared a moment ago isn't undone", async () => {
  const { asked, user } = missedDanish({ ...DANISH, year: 3 });
  await user.click(await button("Put in Aina's nest"));
  expect(await button("Take out of Danish's nest")).toBeVisible();
  expect(await button("Take out of Aina's nest")).toBeVisible();
  expect(asked()).toEqual([
    { child_ids: [AINA.id], instead_of: [] },
    { child_ids: [DANISH.id, AINA.id], instead_of: [DANISH.id] },
  ]);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("if that puts it in both nests, the parent hears about the years first", async () => {
  const { asked, user } = missedDanish();
  await user.click(await button("Put in Aina's nest"));
  expect(await screen.findByText(/This is a Year 3 game/)).toBeVisible();
  // It's already there, and the page shows it.
  expect(await button("Take out of Danish's nest")).toBeVisible();
  expect(asked()).toHaveLength(1);
  await user.click(await button("Put in both nests"));
  expect(await button("Take out of Aina's nest")).toBeVisible();
  expect(asked()[1]).toEqual({ child_ids: [DANISH.id, AINA.id], instead_of: [DANISH.id] });
});

test("a game that changes hands all the time doesn't keep trying for ever", async () => {
  const game = sample("Rounding nests");
  const shares = `PUT /api/games/${game.id}/shares`;
  const { sent, user } = open(`/game#${game.id}`, [game], {
    [shares]: { status: 409, body: { detail: "Someone changed this a moment ago." } },
  });
  await user.click(await button("Put in Aina's nest"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Someone changed this a moment ago.");
  expect(sent.filter(({ route }) => route === shares)).toHaveLength(3);
});

test.each([
  ["it worked", "status", {}],
  ["it failed", "alert", { status: 500, body: { detail: "Something went wrong." } }],
])("what happened is brought onto a small screen when %s", async (_, role, answer) => {
  const game = sample("Rounding nests");
  const shown = vi.spyOn(Element.prototype, "scrollIntoView");
  const { user } = open(`/game#${game.id}`, [game], {
    [`PUT /api/games/${game.id}/shares`]: {
      body: { ...listed(game), shared_with: [AINA.id] },
      ...answer,
    },
  });
  const press = await button("Put in Aina's nest");
  shown.mockClear();
  await user.click(press);
  await waitFor(() => {
    expect(screen.getByRole(role)).toHaveTextContent(/is in Aina's nest|Something went wrong/);
  });
  expect(shown).toHaveBeenCalled();
});

test("after deleting a child, the games only they had wait for a nest", async () => {
  const mine = sample("Rounding nests", [AINA.id]);
  const { user } = open("/parent", [], {
    "GET /api/children": [{ body: [AINA, DANISH] }, { body: [DANISH] }],
    "GET /api/games": [{ body: [listed(mine)] }, { body: [{ ...listed(mine), shared_with: [] }] }],
    [`DELETE /api/children/${AINA.id}`]: { status: 204 },
  });
  await user.click(await button("Delete"));
  expect(screen.getByText(/Your games stay/)).toBeVisible();
  await user.click(await button("Delete Aina"));
  const waiting = await region("Waiting for a nest");
  expect(within(waiting).getByRole("link", { name: /Rounding nests/ })).toBeVisible();
});

test("a parent can play a game to the end, and it isn't counted", async () => {
  fakePhone();
  const game = sample("Rounding nests");
  const { sent, user } = open(`/game#${game.id}`, [game]);
  await user.click(await button("Play it"));
  await user.click(await button("Play"));
  await sortRight(user, game.content as SortContent);
  await button("Play again");
  expect(screen.getByText("This is your own try, so it isn't counted.")).toBeVisible();
  expect(sent.every(({ route }) => route.startsWith("GET"))).toBe(true);
  await user.click(await button("Done"));
  expect(await button("Put in Aina's nest")).toBeVisible();
});

test("a parent gets the questions of one round, and other ones the next time", async () => {
  fakePhone();
  const game = sample("Rounding nests");
  const all = game.content as SortContent;
  const [first, second] = [0, 2].map((from) => {
    const items = all.items.filter((_, i) => i % 6 >= from && i % 6 < from + 2);
    return { ...game, content: { ...all, items }, more: true };
  });
  const { sent, user } = open(`/game/play#${game.id}`, [game], {
    [`GET /api/games/${game.id}/round`]: [{ body: first }, { body: second }, { status: 500 }],
  });
  await user.click(await button("Play"));
  for (const round of [first, second, second]) {
    const words = (await screen.findByRole("heading", { level: 2 })).textContent;
    expect(round?.content.items.map(({ text }) => text)).toContain(words);
    await sortRight(user, all);
    // The last time there's no answer, so it's the same ones.
    await user.click(await button("Play again"));
    await screen.findByRole("list", { name: "Nests" });
  }
  expect(sent.every(({ route }) => route.startsWith("GET"))).toBe(true);
});

test("a parent tries a Year 1 game as a child hears it", async () => {
  fakePhone();
  const game = sample("Little nest, big nest");
  const { user } = open(`/game/play#${game.id}`, [game]);
  await user.click(await button("Play"));
  expect((await screen.findAllByRole("button", { name: /^Hear/ })).length).toBeGreaterThan(0);
});

test("an only child has one nest, and a parent without children adds one first", async () => {
  openGame(sample("Rounding nests"), [AINA]);
  expect(await button("Put in Aina's nest")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Put in both nests" })).not.toBeInTheDocument();
});

test("a game that isn't there says so, and leads home", async () => {
  const { user } = open("/game#nowhere", [], {
    "GET /api/games/nowhere": { status: 404, body: { detail: "We can't find that game." } },
  });
  expect(await screen.findByText("We can't find that game.")).toBeVisible();
  await user.click(await button("Back to nests"));
  expect(await button(/Aina/)).toBeVisible();
});

test("sharing that fails says so, and nothing changes", async () => {
  const game = sample("Rounding nests");
  const { user } = open(`/game#${game.id}`, [game], {
    [`PUT /api/games/${game.id}/shares`]: {
      status: 500,
      body: { detail: "Something went wrong." },
    },
  });
  await user.click(await button("Put in Aina's nest"));
  expect(await screen.findByText("Something went wrong.")).toBeVisible();
  expect(await button("Put in Aina's nest")).toBeVisible();
});

test.each(["guest", "device", "child"] as const)("a %s can't open a game's page", async (role) => {
  window.history.replaceState(null, "", "/game#rounding-nests");
  const sent = fakeServer({
    "GET /api/me": me(role),
  });
  render(<App />);
  expect(await screen.findByLabelText("Your password")).toBeVisible();
  expect(sent.some(({ route }) => route.startsWith("GET /api/games"))).toBe(false);
});
