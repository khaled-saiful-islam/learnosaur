import { screen } from "@testing-library/react";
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
  TO_PICK,
} from "../../test/making";

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const [GOAL] = TO_PICK;
if (!GOAL) throw new Error("Too few goals");
const HERE = `/game#${GAME.id}`;
const NEW = /game for .+ at .+ level/;
const sentence = async () => (await heading(NEW)).textContent.replaceAll("\u00a0", " ");
const withGame = (part: object) => ({
  [`GET /api/games/${GAME.id}`]: { body: { ...GAME, ...part } },
});

test("a game can be made again, with everything filled in to change", async () => {
  const { user, asks } = openMaking(HERE, [{}], withGame({ level: "easy", type: "match" }));
  expect(await screen.findByText(/You get a new game, and this one stays/)).toBeVisible();
  await user.click(await button("Make it again"));
  expect(await sentence()).toMatch(/^Make a Maths game for Aina at Easy level, played by match/);
  expect(address()).toBe(`/make#${AINA.id}`);
  expect(await promptBox()).toHaveValue("Rounding, with eggs");
  expect(await button(`Take off: ${GOAL.words}`)).toBeVisible();
  expect(screen.getByText(/“Nests of ten” again.*the old one stays/)).toBeVisible();

  await user.click(await button("Make this game"));
  await later(0);
  const [ask] = asks();
  expect(ask).toEqual({
    id: ask?.id,
    year: 3,
    subject: "maths",
    level: "easy",
    type: "match",
    goals: [GOAL.code],
    prompt: "Rounding, with eggs",
  });
  expect(ask?.id).not.toBe(GAME.id);
});

test("one of our own games can have more goals than a new one may: the first three stay", async () => {
  const goals = TO_PICK.slice(0, 4).map(({ code, words }) => ({ code, words }));
  expect(goals).toHaveLength(4);
  const { user, asks } = openMaking(HERE, [{}], withGame({ goals }));
  await user.click(await button("Make it again"));
  await user.click(await button("Make this game"));
  await later(0);
  expect(asks()[0]?.goals).toEqual(goals.slice(0, 3).map(({ code }) => code));
});

test("Back leads to the game, and the old one is still there", async () => {
  const { user } = openMaking(HERE);
  await user.click(await button("Make it again"));
  await heading(NEW);
  window.history.back();
  await later(50);
  expect(await heading("Nests of ten")).toBeVisible();
});

test("a game that was made a moment ago can be made again too", async () => {
  const { user } = openMaking(`/make#${AINA.id}`, [READY]);
  await user.type(await promptBox(), "Anything");
  await user.click(await button("Make this game"));
  expect(await heading("Nests of ten is ready!")).toBeVisible();
  await user.click(await button("Make it again"));
  expect(await sentence()).toContain("for Aina");
  expect(await promptBox()).toHaveValue("Rounding, with eggs");
});

test("an older game has no goals and no prompt, and the page asks for one of them", async () => {
  const { user, asks } = openMaking(HERE, [{}], withGame({ goals: [], prompt: null }));
  expect(await heading("Nests of ten")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "What it practises" })).not.toBeInTheDocument();
  await user.click(await button("Make it again"));
  expect(await promptBox()).toHaveValue("");
  await user.click(await button("Make this game"));
  expect(await screen.findByRole("alert")).toHaveTextContent("There's nothing to make yet.");
  expect(asks()).toEqual([]);
});

test("it's for the child who has it, if both are in that year", async () => {
  const twin = { ...DANISH, year: 3 };
  const { user } = openMaking(HERE, [{}], {
    ...withGame({ shared_with: [DANISH.id] }),
    "GET /api/children": { body: [AINA, twin] },
  });
  await user.click(await button("Make it again"));
  expect(await sentence()).toContain("for Danish");
});

test("nobody is in that year any more: the goals go, and the page says so", async () => {
  const { user, asks } = openMaking(HERE, [{}], { "GET /api/children": { body: [DANISH] } });
  await user.click(await button("Make it again"));
  expect(await sentence()).toContain("for Danish");
  expect(await screen.findByText(/for Year 3, so pick goals for Year 5/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /^Take off/ })).not.toBeInTheDocument();
  expect(await promptBox()).toHaveValue("Rounding, with eggs");
  await user.click(await button("Make this game"));
  await later(0);
  expect(asks()).toMatchObject([{ year: 5, goals: [] }]);
});

test("goals of another year aren't sent, also if the list doesn't load", async () => {
  const { user, asks } = openMaking(HERE, [{}], {
    "GET /api/children": { body: [DANISH] },
    "GET /api/syllabus/maths?year=5": { status: 500, body: {} },
  });
  await user.click(await button("Make it again"));
  await user.click(await button("Make this game"));
  await later(0);
  expect(asks()).toMatchObject([{ year: 5, goals: [], prompt: "Rounding, with eggs" }]);
});

test("without a child there's nobody to make it for", async () => {
  openMaking(HERE, [{}], { "GET /api/children": { body: [] } });
  expect(await button("Delete this game")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Make it again" })).not.toBeInTheDocument();
});

test("words they were still writing for another game can be put back", async () => {
  const first = openMaking(`/make#${AINA.id}`);
  await first.user.type(await promptBox(), "Dinosaurs who count");
  first.unmount();
  const { user } = openMaking(HERE);
  await user.click(await button("Make it again"));
  expect(await promptBox()).toHaveValue("Rounding, with eggs");
  await user.click(await button("Put my own words back"));
  expect(await promptBox()).toHaveValue("Dinosaurs who count");
});

test("a game that's being made meanwhile isn't forgotten", async () => {
  const first = openMaking(`/make#${AINA.id}`);
  await first.user.type(await promptBox(), "Sharks");
  await first.user.click(await button("Make this game"));
  await later(0);
  first.unmount();
  const { user } = openMaking(HERE);
  await user.click(await button("Make it again"));
  expect(await promptBox()).toHaveValue("Rounding, with eggs");
  // "Sharks" went to the server, so there's nothing to put back.
  expect(screen.queryByRole("button", { name: "Put my own words back" })).not.toBeInTheDocument();
  // It really goes to the nests, not back to the game they came from.
  await user.click(await button("Back to nests"));
  expect(await screen.findByRole("link", { name: /Making your game/ })).toBeVisible();
});

test("while it's being made again, Back to nests doesn't lead to the old game", async () => {
  const { user } = openMaking(`/game#${GAME.id}`, [{ step: "writing" }]);
  await user.click(await button("Make it again"));
  await user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  await later(600);
  await user.click(await button("Back to nests"));
  expect(await heading("What will they play next?")).toBeVisible();
});

test("the note goes when the next game starts with an empty page", async () => {
  const { user } = openMaking(HERE, [READY]);
  await user.click(await button("Make it again"));
  await user.click(await button("Make this game"));
  await user.click(await button("Make another game"));
  expect(await promptBox()).toHaveValue("");
  expect(screen.queryByText(/the old one stays/)).not.toBeInTheDocument();
});

test("a game deleted right after it was made doesn't stand in the way of the next one", async () => {
  const { user } = openMaking("/parent", [READY], {
    [`DELETE /api/games/${GAME.id}`]: { status: 204 },
  });
  await user.click(await screen.findByRole("link", { name: "Make a game" }));
  await user.type(await promptBox(), "Anything");
  await user.click(await button("Make this game"));
  expect(await heading("Nests of ten is ready!")).toBeVisible();
  await user.click(await button("Delete this game"));
  await later(600);
  await user.click(await button("Delete it"));
  expect(await heading("What will they play next?")).toBeVisible();
  await user.click(await screen.findByRole("link", { name: "Make a game" }));
  expect(await promptBox()).toHaveValue("");
});
