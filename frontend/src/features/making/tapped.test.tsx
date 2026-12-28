import { screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AINA, DANISH } from "../../test/family";
import {
  address,
  button,
  heading,
  later,
  openMaking,
  promptBox,
  READY,
  TO_PICK,
  TOGETHER,
} from "../../test/making";
import { makeFor, makeWith, readAddress } from "./address";

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const [ONE, TWO] = TO_PICK;
const [APART] = TOGETHER;
if (!ONE || !TWO || !APART) throw new Error("Too few goals");
const HERE = makeFor(AINA.id);
const forGoal = ({ code }: { code: string }) => makeWith(AINA.id, "maths", code);
const takeOff = ({ words }: { words: string }) => button(`Take off: ${words}`);
const anyPicked = () => screen.queryByRole("button", { name: /^Take off/ });

test("the address says for whom, and which goal", () => {
  expect(makeWith("a1", "maths", "3Nc.02")).toBe("/make#a1/maths/3Nc.02");
  const goal = { subject: "maths", code: "3Nc.02" };
  expect(readAddress("a1/maths/3Nc.02")).toEqual({ childId: "a1", step: "", goal });
  expect(readAddress("a1")).toEqual({ childId: "a1", step: "", goal: null });
  expect(readAddress("a1/goals")).toEqual({ childId: "a1", step: "goals", goal: null });
  expect(readAddress("a1/b7")).toEqual({ childId: "a1", step: "b7", goal: null });
  expect(readAddress("a1/maths/")).toEqual({ childId: "a1", step: "", goal: null });
});

test("a goal in the address is picked, once", async () => {
  const first = openMaking(forGoal(ONE));
  expect(await takeOff(ONE)).toBeVisible();
  expect(address()).toBe(HERE);
  await first.user.click(await takeOff(ONE));
  expect(anyPicked()).toBeNull();
  first.unmount();
  // Loading the page again doesn't bring it back.
  openMaking(address());
  await promptBox();
  await later(0);
  expect(anyPicked()).toBeNull();
});

test("the game is asked for with that goal, and nothing else is needed", async () => {
  const { user, asks } = openMaking(forGoal(ONE));
  await takeOff(ONE);
  await user.click(await button("Make this game"));
  await later(0);
  expect(asks()).toMatchObject([
    { subject: "maths", year: 3, level: "medium", type: null, goals: [ONE.code], prompt: "" },
  ]);
});

test("it takes the place of what was picked before, and their words can be put back", async () => {
  const first = openMaking(forGoal(ONE));
  await takeOff(ONE);
  await first.user.type(await promptBox(), "Dinosaurs who count");
  first.unmount();
  const { user } = openMaking(forGoal(TWO));
  expect(await takeOff(TWO)).toBeVisible();
  expect(screen.queryByRole("button", { name: `Take off: ${ONE.words}` })).toBeNull();
  expect(await promptBox()).toHaveValue("");
  expect(screen.queryByText("You can change anything in it.")).toBeNull();
  await user.click(await button("Put my own words back"));
  expect(await promptBox()).toHaveValue("Dinosaurs who count");
});

test("looking at another goal first doesn't lose their words", async () => {
  const first = openMaking(HERE);
  await first.user.type(await promptBox(), "Dinosaurs who count");
  first.unmount();
  const second = openMaking(forGoal(ONE));
  await takeOff(ONE);
  second.unmount();
  const { user } = openMaking(forGoal(TWO));
  await takeOff(TWO);
  await user.click(await button("Put my own words back"));
  expect(await promptBox()).toHaveValue("Dinosaurs who count");
});

test("the same goal again goes on with what they were writing for it", async () => {
  const first = openMaking(forGoal(ONE));
  await takeOff(ONE);
  await first.user.type(await promptBox(), "With sharks");
  first.unmount();
  openMaking(forGoal(ONE));
  expect(await takeOff(ONE)).toBeVisible();
  expect(await promptBox()).toHaveValue("With sharks");
});

test("a game that's being made meanwhile isn't opened instead, and isn't forgotten", async () => {
  const first = openMaking(HERE);
  await first.user.type(await promptBox(), "Sharks");
  await first.user.click(await button("Make this game"));
  await later(0);
  first.unmount();
  const { user } = openMaking(forGoal(ONE));
  expect(await takeOff(ONE)).toBeVisible();
  expect(address()).toBe(HERE);
  // "Sharks" went to the server, so there's nothing to put back.
  expect(screen.queryByRole("button", { name: "Put my own words back" })).toBeNull();
  // It really goes to the nests, not back to the map.
  await user.click(await button("Back to nests"));
  expect(await screen.findByRole("link", { name: /Making your game/ })).toBeVisible();
});

test("asked again for a goal whose game is being made, it's another game", async () => {
  const first = openMaking(forGoal(ONE));
  await takeOff(ONE);
  await first.user.click(await button("Make this game"));
  await later(0);
  const [asked] = first.asks();
  first.unmount();
  const { user, asks } = openMaking(forGoal(ONE));
  await takeOff(ONE);
  await user.click(await button("Make this game"));
  await later(0);
  expect(asks()).toHaveLength(1);
  expect(asks()[0]?.id).not.toBe(asked?.id);
});

test("after that game the page starts empty again", async () => {
  const { user } = openMaking(forGoal(ONE), [READY]);
  await takeOff(ONE);
  await user.click(await button("Make this game"));
  await user.click(await button("Make another game"));
  await promptBox();
  expect(anyPicked()).toBeNull();
});

test.each([
  ["nobody knows", "9Zz.99"],
  ["of another year", "5Nc.01"],
  ["to do together", APART.code],
])("a goal %s is never picked or sent", async (_, code) => {
  const { user, asks } = openMaking(makeWith(AINA.id, "maths", code));
  expect(await screen.findByText(/You can skip this/)).toBeVisible();
  await user.click(await button("Make this game"));
  expect(await screen.findByRole("alert")).toHaveTextContent("There's nothing to make yet.");
  expect(asks()).toEqual([]);
});

test("a goal for nobody in this family leads home", async () => {
  openMaking(makeWith("z9", "maths", ONE.code), undefined, {
    "GET /api/children": { body: [DANISH] },
  });
  expect(await heading("What will they play next?")).toBeVisible();
});
