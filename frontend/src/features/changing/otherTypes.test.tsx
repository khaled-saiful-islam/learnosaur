import { screen } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { box, changed, gameOf, itemIn, openGame, press, title } from "../../test/changing";

const SORT = gameOf("sort");
const ORDER = gameOf("order");
const SPOT = gameOf("spot");
const radio = (name: string | RegExp) => screen.findByRole("radio", { name });

beforeEach(() => {
  sessionStorage.clear();
});

test("sorting: the words on the egg and the nest it belongs in", async () => {
  // 32 goes to 30.
  const { user, saves } = openGame("/game/change#g1/i1", SORT);
  expect(await box("On the egg")).toHaveValue("32");
  expect(await radio("30")).toBeChecked();
  await user.clear(await box("On the egg"));
  await user.type(await box("On the egg"), "38");
  await user.click(await radio("40"));
  expect(await radio("30")).not.toBeChecked();
  await user.click(await press("Save"));
  expect(await title(SORT.title)).toBeVisible();
  expect(saves()).toEqual([{ ...itemIn(SORT, "i1"), text: "38", group: "g40" }]);
});

test("ordering: every plate in the right order, and two can swap", async () => {
  // Smallest first: 178, 312, 540, 905
  const { user, saves } = openGame("/game/change#g1/i1", ORDER);
  expect(await box("Plate 1")).toHaveValue("178");
  expect(await box("Plate 4")).toHaveValue("905");
  await user.click(await press("Swap 178 and 312"));
  expect(await box("Plate 1")).toHaveValue("312");
  expect(await box("Plate 2")).toHaveValue("178");
  // The keyboard stays where it was, so they can swap them back.
  expect(await press("Swap 312 and 178")).toHaveFocus();
  await user.click(await press("Swap 312 and 178"));
  await user.clear(await box("Plate 1"));
  await user.type(await box("Plate 1"), "120");
  await user.click(await press("Save"));
  expect(await title(ORDER.title)).toBeVisible();
  expect(saves()).toEqual([{ ...itemIn(ORDER, "i1"), cards: ["120", "312", "540", "905"] }]);
});

test("find the slip: each line, which one is wrong, and what it should be", async () => {
  // 30 + 20 = 50, 4 + 5 = 8, 50 + 9 = 59
  const { user, saves } = openGame("/game/change#g1/i1", SPOT);
  expect(await box("Line 2")).toHaveValue("4 + 5 = 8");
  expect(await radio("The mistake: 4 + 5 = 8")).toBeChecked();
  expect(await box("It should say")).toHaveValue("4 + 5 = 9");
  await user.clear(await box("Line 2"));
  await user.type(await box("Line 2"), "4 + 5 = 9");
  await user.clear(await box("Line 3"));
  await user.type(await box("Line 3"), "50 + 9 = 95");
  await user.click(await radio("The mistake: 50 + 9 = 95"));
  await user.clear(await box("It should say"));
  await user.type(await box("It should say"), "50 + 9 = 59");
  await user.click(await press("Save"));
  expect(await title(SPOT.title)).toBeVisible();
  expect(saves()).toEqual([
    {
      ...itemIn(SPOT, "i1"),
      lines: ["30 + 20 = 50", "4 + 5 = 9", "50 + 9 = 95"],
      wrong: 2,
      fix: "50 + 9 = 59",
    },
  ]);
});

test("a rule of the server is said in its own words", async () => {
  const { user } = openGame("/game/change#g1/i1", SPOT, {
    "PUT /api/games/g1/items/*": {
      status: 422,
      body: { detail: "What it should say is already one of the lines." },
    },
  });
  await user.clear(await box("It should say"));
  await user.type(await box("It should say"), "50 + 9 = 59");
  await user.click(await press("Save"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "What it should say is already one of the lines.",
  );
});

const why = (game: Parameters<typeof itemIn>[0]) => String(itemIn(game, "i1")?.why);

test.each([
  ["sort", SORT, ["On the egg"]],
  ["order", ORDER, ["The question", "Plate 1", "Plate 4"]],
  ["spot", SPOT, ["The question", "Line 1", "Line 3", "It should say"]],
] as const)("%s: nothing can change while it's being checked", async (_, game, names) => {
  const { user } = openGame("/game/change#g1/i1", game, {
    "PUT /api/games/g1/items/*": () => new Promise<never>(() => undefined),
  });
  await user.type(await box("Why is it right?"), " Yes.");
  await user.click(await press("Save"));
  expect(await press("Checking…")).toBeVisible();
  for (const name of names) expect(await box(name)).toHaveAttribute("readonly");
  for (const swap of screen.queryAllByRole("button", { name: /^Swap/ })) await user.click(swap);
  for (const each of screen.queryAllByRole("radio")) await user.click(each);
  expect(JSON.parse(sessionStorage.getItem("learnosaur-changes-1") ?? "{}")).toMatchObject({
    "g1/i1": { now: { item: { ...itemIn(game, "i1"), why: `${why(game)} Yes.` } } },
  });
});

test("an empty plate is named, and gets the keyboard", async () => {
  const game = changed(ORDER, "i1", { cards: ["1", "2", "3"] });
  const { user } = openGame("/game/change#g1/i1", game);
  await user.clear(await box("Plate 3"));
  await user.click(await press("Save"));
  expect(await box("Plate 3")).toHaveFocus();
  expect(await box("Plate 3")).toHaveAccessibleDescription("Write something here.");
});
