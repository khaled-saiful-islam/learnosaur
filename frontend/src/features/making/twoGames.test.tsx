import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AINA, DANISH } from "../../test/family";
import {
  address,
  button,
  GAME,
  heading,
  later,
  openMaking,
  promptBox,
  READY,
} from "../../test/making";
import { madeUp } from "../../test/syllabus";

/** Two games on their way at once: each parent's wish is asked for, and for the right child. */

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const FOR_AINA = `/make#${AINA.id}`;
const FOR_DANISH = `/make#${DANISH.id}`;
const TWIN = { ...DANISH, year: AINA.year };
const TWINS = { "GET /api/children": { body: [AINA, TWIN] } };
const GOING = [{ step: "writing" }] as const;
const NO_CONNECTION = () => {
  throw new Error("no connection");
};
type Page = ReturnType<typeof openMaking>;

const make = async ({ user }: Page, words: string) => {
  await user.clear(await promptBox());
  await user.type(await promptBox(), words);
  await user.click(await button("Make this game"));
};

/** Aina's game is being made, and the parent has gone somewhere else. Says its ID. */
async function startForAina(routes: Parameters<typeof openMaking>[2] = {}) {
  const page = openMaking(FOR_AINA, [...GOING], routes);
  await make(page, "Eggs for tea");
  await heading("Making a game for Aina");
  page.unmount();
  return page.asks()[0]?.id ?? "";
}

test("a game for another child is asked for while the first is still being made", async () => {
  const first = await startForAina();
  const page = openMaking(FOR_DANISH, [...GOING]);
  await make(page, "Sharks who share");
  expect(await heading("Making a game for Danish")).toBeVisible();
  const [ask, ...more] = page.asks();
  expect(more).toEqual([]);
  expect(ask).toMatchObject({ year: 5, prompt: "Sharks who share" });
  expect(ask?.id).not.toBe(first);
  expect(address()).toBe(`${FOR_DANISH}/${ask?.id ?? ""}`);
});

test("two children in the same year never share one game", async () => {
  const first = await startForAina(TWINS);
  const page = openMaking(FOR_DANISH, [...GOING], TWINS);
  // It's not the first child's game that opens here. The same words make another one.
  await make(page, "Eggs for tea");
  expect(await heading("Making a game for Danish")).toBeVisible();
  expect(page.asks()).toHaveLength(1);
  expect(page.asks()[0]?.id).not.toBe(first);
});

test("the other child chosen on the page itself gets a game of their own", async () => {
  const page = openMaking(FOR_AINA, [...GOING], {
    ...TWINS,
    "POST /api/builds": [NO_CONNECTION, { status: 201, body: { id: "b2", step: "reading" } }],
  });
  await make(page, "Eggs for tea");
  await screen.findByRole("alert");
  await page.user.click(await button("Aina"));
  await page.user.click(await button(/^Danish, Year/));
  await make(page, "Eggs for tea");
  await later(0);
  const ids = page.asks().map(({ id }) => id);
  expect(new Set(ids).size).toBe(2);
});

test("a second, different game for the same child is asked for too", async () => {
  const first = await startForAina();
  const page = openMaking(`/game#${GAME.id}`, [...GOING]);
  await page.user.click(await button("Make it again"));
  await page.user.click(await button("Make this game"));
  expect(await heading("Making a game for Aina")).toBeVisible();
  expect(page.asks()).toMatchObject([{ prompt: "Rounding, with eggs" }]);
  expect(address()).toBe(`${FOR_AINA}/${page.asks()[0]?.id ?? ""}`);
  expect(page.asks()[0]?.id).not.toBe(first);
});

test("also if they left before the server had answered", async () => {
  let answer: (it: { status: number; body: unknown }) => void = () => undefined;
  const page = openMaking("/parent", [...GOING], {
    "POST /api/builds": () => new Promise((resolve) => (answer = resolve)),
  });
  await page.user.click(await screen.findByRole("link", { name: "Make a game" }));
  await make(page, "Eggs for tea");
  act(() => {
    window.history.back();
  });
  await heading("What will they play next?");
  answer({ status: 201, body: { id: page.asks()[0]?.id, step: "reading" } });
  await later(0);
  page.unmount();
  const again = openMaking(`/game#${GAME.id}`, [...GOING]);
  await again.user.click(await button("Make it again"));
  await again.user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(again.asks()).toHaveLength(1);
});

test("a game whose reply got lost is only looked for once: after that it has arrived", async () => {
  const page = openMaking(FOR_AINA, [...GOING], { "POST /api/builds": NO_CONNECTION });
  await make(page, "Eggs for tea");
  await screen.findByRole("alert");
  await make(page, "Eggs for lunch");
  // It's being made after all, so that's what they see.
  await heading("Making a game for Aina");
  expect(page.asks()).toHaveLength(1);
  page.unmount();
  const next = openMaking(FOR_AINA, [...GOING]);
  expect(await promptBox()).toHaveValue("Eggs for lunch");
  await next.user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(next.asks()).toMatchObject([{ prompt: "Eggs for lunch" }]);
});

test("the egg on the home page leads to the child whose game it is", async () => {
  const visit = async () => {
    const page = openMaking(FOR_DANISH);
    await promptBox();
    page.unmount();
  };
  await visit();
  const first = await startForAina();
  await visit();
  // Danish's nest is open now.
  const { user } = openMaking(`/parent#${DANISH.id}`, [...GOING]);
  await user.click(await screen.findByRole("link", { name: /Making your game/ }));
  expect(await heading("Making a game for Aina")).toBeVisible();
  expect(address()).toBe(`${FOR_AINA}/${first}`);
});

test("the home page starts a game for the other child while the first is being made", async () => {
  await startForAina();
  const page = openMaking(`/parent#${DANISH.id}`, [...GOING]);
  await page.user.click(await screen.findByRole("link", { name: "Make a game for Danish" }));
  await make(page, "Sharks who share");
  expect(await heading("Making a game for Danish")).toBeVisible();
  expect(page.asks()).toMatchObject([{ year: 5, prompt: "Sharks who share" }]);
});

test("that way is only there when the egg doesn't lead to a game for this child", async () => {
  const wayFor = (name: string) => screen.queryByRole("link", { name: `Make a game for ${name}` });
  const before = openMaking(`/parent#${DANISH.id}`);
  expect(await screen.findByRole("link", { name: "Make a game" })).toBeVisible();
  expect(wayFor("Danish")).toBeNull();
  before.unmount();
  await startForAina();
  const { user } = openMaking("/parent", [...GOING]);
  expect(await screen.findByRole("link", { name: /Making your game/ })).toBeVisible();
  expect(wayFor("Aina")).toBeNull();
  await user.click(await button(/^Danish/));
  expect(wayFor("Danish")).toBeVisible();
  await user.click(await button(/^Aina/));
  expect(wayFor("Aina")).toBeNull();
});

test("if the second game is refused, the home page still shows the first", async () => {
  await startForAina();
  const page = openMaking(FOR_DANISH, [...GOING], {
    "POST /api/builds": { status: 422, body: { detail: "Pick something from Year 5." } },
  });
  await make(page, "Sharks who share");
  expect(await screen.findByRole("alert")).toHaveTextContent("Pick something from Year 5.");
  await page.user.click(await button("Back to nests"));
  expect(await screen.findByRole("link", { name: /Making your game/ })).toBeVisible();
});

test("the first game being ready leaves the words for the second alone", async () => {
  const first = await startForAina();
  const page = openMaking(FOR_DANISH);
  await page.user.clear(await promptBox());
  await page.user.type(await promptBox(), "Sharks who share");
  page.unmount();
  openMaking(`${FOR_AINA}/${first}`, [READY]).unmount();
  const ready = openMaking(`${FOR_AINA}/${first}`, [READY]);
  await heading("Nests of ten is ready!");
  ready.unmount();
  openMaking(FOR_DANISH);
  expect(await promptBox()).toHaveValue("Sharks who share");
});

const NO_SCHOOL_WORK = {
  step: "refused",
  problem: "This isn't school work.",
  instead: null,
} as const;

test("words that no game was made from can still come back when the next game is ready", async () => {
  await startForAina();
  const home = openMaking("/parent", [NO_SCHOOL_WORK]);
  await home.user.click(await screen.findByRole("link", { name: /We couldn't make your game/ }));
  await screen.findByRole("alert");
  home.unmount();
  // From a goal of the syllabus they begin another one, and that one works.
  const goal = madeUp(3).areas[0]?.topics[0]?.objectives[0]?.code ?? "";
  const next = openMaking(`${FOR_AINA}/maths/${goal}`, [READY]);
  expect(await button("Put my own words back")).toBeVisible();
  await make(next, "Sharks who share");
  await heading("Nests of ten is ready!");
  await next.user.click(await button("Make another game"));
  expect(await promptBox()).toHaveValue("");
  await later(600);
  await next.user.click(await button("Put my own words back"));
  expect(await promptBox()).toHaveValue("Eggs for tea");
  expect(screen.queryByRole("button", { name: "Put my own words back" })).toBeNull();
});

test("what a game's words were is said right, also when the next one's are in the box", async () => {
  const id = await startForAina();
  const goal = madeUp(3).areas[0]?.topics[0]?.objectives[0]?.code ?? "";
  const next = openMaking(`${FOR_AINA}/maths/${goal}`);
  await next.user.type(await promptBox(), "Sharks who share");
  next.unmount();
  openMaking(`${FOR_AINA}/${id}`, [NO_SCHOOL_WORK]);
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("This isn't school work.");
  expect(await promptBox()).toHaveValue("Sharks who share");
  expect(screen.queryByText(/What you wrote is still here/)).toBeNull();
  expect(
    screen.getByText(/These are the words for your next game. What you wrote before can come back/),
  ).toBeVisible();
  expect(await button("Put my own words back")).toBeVisible();
});

test("the words of a game that's being made say so, when another one failed", async () => {
  const id = await startForAina();
  const goal = madeUp(3).areas[0]?.topics[0]?.objectives[0]?.code ?? "";
  const next = openMaking(`${FOR_AINA}/maths/${goal}`, [...GOING]);
  await make(next, "Sharks who share");
  await heading("Making a game for Aina");
  next.unmount();
  openMaking(`${FOR_AINA}/${id}`, [NO_SCHOOL_WORK]);
  await screen.findByRole("alert");
  expect(await promptBox()).toHaveValue("Sharks who share");
  expect(screen.getByText(/These are the words for the game that's being made/)).toBeVisible();
});

test("why the first game didn't work can be read, also after writing the second", async () => {
  await startForAina();
  const page = openMaking(FOR_DANISH);
  await page.user.type(await promptBox(), "Sharks who share");
  page.unmount();
  const { user } = openMaking("/parent", [NO_SCHOOL_WORK]);
  await user.click(await screen.findByRole("link", { name: /We couldn't make your game/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This isn't school work.");
  expect(await promptBox()).toHaveValue("Eggs for tea");
});

/** Aina's game is being made, and then Danish's too. Says both IDs. */
async function startBoth() {
  const forAina = await startForAina();
  const page = openMaking(FOR_DANISH, [...GOING]);
  await make(page, "Sharks who share");
  await heading("Making a game for Danish");
  page.unmount();
  return { forAina, forDanish: page.asks()[0]?.id ?? "" };
}
const build = (id: string, state: object) => ({
  body: { id, step: "writing", game_id: null, problem: null, instead: null, ...state },
});
const eggs = () =>
  screen.getAllByRole("link", { name: /game(…| is ready!|\. See why)$/ }).map((egg) => [
    // The names stand in a <bdi>.
    egg.textContent,
    egg.getAttribute("href"),
  ]);

test("the home page shows both games on their way, each beside its own child's nest", async () => {
  const { forAina, forDanish } = await startBoth();
  const { user } = openMaking("/parent", [...GOING]);
  await screen.findByRole("link", { name: /Danish's game/ });
  expect(eggs()).toEqual([
    ["Making Aina's game…", `${FOR_AINA}/${forAina}`],
    ["Making Danish's game…", `${FOR_DANISH}/${forDanish}`],
  ]);
  // Each leads to its own game.
  await user.click(screen.getByRole("link", { name: /Aina's game/ }));
  expect(await heading("Making a game for Aina")).toBeVisible();
  expect(address()).toBe(`${FOR_AINA}/${forAina}`);
});

test("one is ready, the other isn't: each egg says its own, and what's been read goes", async () => {
  const { forAina, forDanish } = await startBoth();
  const routes = {
    [`GET /api/builds/${forAina}`]: build(forAina, READY),
    [`GET /api/builds/${forDanish}`]: build(forDanish, {}),
  };
  const page = openMaking("/parent", [], routes);
  await screen.findByRole("link", { name: /ready/ });
  expect(eggs().map(([words]) => words)).toEqual([
    "Aina's new game is ready!",
    "Making Danish's game…",
  ]);
  await page.user.click(screen.getByRole("link", { name: /ready/ }));
  await heading("Nests of ten is ready!");
  page.unmount();
  openMaking("/parent", [], routes);
  // Only one is left, so there's nothing to tell apart.
  expect(await screen.findByRole("link", { name: "Making your game…" })).toHaveAttribute(
    "href",
    `${FOR_DANISH}/${forDanish}`,
  );
  expect(screen.queryByRole("link", { name: /ready/ })).toBeNull();
});

test("why the first of two didn't work is told once, and the second stays", async () => {
  const { forAina, forDanish } = await startBoth();
  const refused = { step: "refused", problem: "This isn't school work." };
  const routes = {
    [`GET /api/builds/${forAina}`]: build(forAina, refused),
    [`GET /api/builds/${forDanish}`]: build(forDanish, {}),
  };
  const page = openMaking("/parent", [], routes);
  await page.user.click(await screen.findByRole("link", { name: /couldn't make Aina's game/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This isn't school work.");
  page.unmount();
  openMaking("/parent", [], routes);
  await screen.findByRole("link", { name: "Making your game…" });
  expect(screen.queryByRole("link", { name: /couldn't/ })).toBeNull();
});

test("one that can't be asked about hides nothing of the other", async () => {
  const { forAina, forDanish } = await startBoth();
  openMaking("/parent", [], {
    [`GET /api/builds/${forAina}`]: { status: 404, body: { detail: "It isn't there." } },
    [`GET /api/builds/${forDanish}`]: build(forDanish, {}),
  });
  expect(await screen.findByRole("link", { name: /Danish's game/ })).toBeVisible();
  await later(0);
  expect(screen.queryByRole("link", { name: /Aina's/ })).toBeNull();
});

test("two games for the same child are both there", async () => {
  await startForAina();
  const again = openMaking(`/game#${GAME.id}`, [...GOING]);
  await again.user.click(await button("Make it again"));
  await again.user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  again.unmount();
  openMaking(`/parent#${DANISH.id}`, [...GOING]);
  expect(await screen.findAllByRole("link", { name: "Making Aina's game…" })).toHaveLength(2);
  // And the way to one for Danish, because neither egg leads there.
  expect(screen.getByRole("link", { name: "Make a game for Danish" })).toBeVisible();
});

test("a game the server refused to start isn't on its way", async () => {
  const first = await startForAina();
  const page = openMaking(FOR_DANISH, [...GOING], {
    "POST /api/builds": { status: 422, body: { detail: "Pick something from Year 5." } },
  });
  await make(page, "Sharks who share");
  await screen.findByRole("alert");
  page.unmount();
  openMaking("/parent", [...GOING]);
  const [only, ...more] = await screen.findAllByRole("link", { name: /^Making/ });
  expect(more).toEqual([]);
  expect(only).toHaveAttribute("href", `${FOR_AINA}/${first}`);
});
