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
  // It's not the first child's game that opens here. Their words may do for the second one too.
  expect(await promptBox()).toHaveValue("Eggs for tea");
  await page.user.click(await button("Make this game"));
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
  await page.user.click(await button("Make this game"));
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

test("why the first game didn't work can be read, also after writing the second", async () => {
  await startForAina();
  const page = openMaking(FOR_DANISH);
  await page.user.type(await promptBox(), " with sharks");
  page.unmount();
  const refused = { step: "refused", problem: "This isn't school work.", instead: null } as const;
  const { user } = openMaking("/parent", [refused]);
  await user.click(await screen.findByRole("link", { name: /We couldn't make your game/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This isn't school work.");
  expect(await promptBox()).toHaveValue("Eggs for tea with sharks");
});
