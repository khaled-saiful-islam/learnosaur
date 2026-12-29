import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { bankGame, openBank } from "../../test/bank";
import { pass } from "../../test/clock";
import { AINA, DANISH } from "../../test/family";
import { point } from "../../test/fingers";

/** Taking a game from the shelf of the bank into a nest (BANK-6, SHARE-3, SHARE-5). */

const SAME_YEAR = { ...DANISH, year: 3 };
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const link = (name: string | RegExp) => screen.findByRole("link", { name });
const says = (words: string) =>
  waitFor(() => {
    const said = screen.getAllByRole("status").map(({ textContent }) => textContent);
    expect(said.join("|")).toContain(words);
  });
const choose = (name: string) => screen.findByRole("menuitem", { name });
const COPY = "POST /api/bank/silly-sums/copy";

test("Put in a nest gives the family its own game, and says so", async () => {
  const { user, saved } = openBank({ games: [bankGame("Silly sums"), bankGame("Dino steps")] });
  await user.click(await button("Put in a nest: Silly sums"));
  const menu = await screen.findByRole("menu", { name: "Put Silly sums in" });
  expect(
    within(menu)
      .getAllByRole("menuitem")
      .map(({ textContent }) => textContent),
  ).toEqual(["Aina's nest", "Danish's nest", "Both nests", "Keep it for later"]);
  await user.click(await choose("Aina's nest"));
  await says("Silly sums is in Aina's nest.");
  expect(saved()).toEqual([{ route: COPY, body: { child_ids: [AINA.id] } }]);
  // It stays where it was, and says that they have it.
  expect(await link("You have this one: Silly sums")).toHaveAttribute(
    "href",
    "/game#my-silly-sums",
  );
  expect(screen.queryByRole("button", { name: "Put in a nest: Silly sums" })).toBeNull();
  expect(await button("Put in a nest: Dino steps")).toBeVisible();
});

test("it can be taken out again right there, and put back", async () => {
  const { user, saved } = openBank({ games: [bankGame("Silly sums")] });
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Aina's nest"));
  await user.click(await button("Take it out again"));
  await says("Silly sums is out of Aina's nest. It's waiting for a nest on your home page.");
  expect(saved()[1]).toEqual({
    route: "PUT /api/games/my-silly-sums/shares",
    body: { child_ids: [], instead_of: [AINA.id] },
  });
  await user.click(await button("Put it back"));
  await says("Silly sums is in Aina's nest.");
  expect(saved()[2]?.body).toEqual({ child_ids: [AINA.id], instead_of: [] });
});

test("both nests: children in different years are asked about first", async () => {
  const { user, saved } = openBank({ games: [bankGame("Silly sums")] });
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Both nests"));
  const question = await screen.findByRole("group", { name: "Put it in both nests?" });
  expect(question).toHaveTextContent(
    "This is a Year 3 game. Aina is in Year 3, and Danish is in Year 5.",
  );
  await user.click(within(question).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("group", { name: "Put it in both nests?" })).toBeNull();
  expect(saved()).toEqual([]);

  await pass(600);
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Both nests"));
  await user.click(await button("Put in both nests"));
  await says("Silly sums is in both nests.");
  expect(saved()).toEqual([{ route: COPY, body: { child_ids: [AINA.id, DANISH.id] } }]);
  await user.click(await button("Take it out again"));
  await says("Silly sums is out of both nests.");
});

test("both nests: nothing is asked if the children are in the same year", async () => {
  const { user, saved } = openBank({
    family: [AINA, SAME_YEAR],
    games: [bankGame("Silly sums")],
  });
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Both nests"));
  await says("Silly sums is in both nests.");
  expect(saved()).toHaveLength(1);
});

test("a parent can only keep it, and share it another day", async () => {
  const { user, saved } = openBank({ games: [bankGame("Silly sums")] });
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Keep it for later"));
  await says("Silly sums is yours now. It's waiting for a nest on your home page.");
  expect(saved()).toEqual([{ route: COPY, body: { child_ids: [] } }]);
  expect(screen.queryByRole("button", { name: "Take it out again" })).toBeNull();
});

test("an only child has one nest, and the game can still be kept", async () => {
  const { user, saved } = openBank({ family: [AINA], games: [bankGame("Silly sums")] });
  await user.click(await button("Put in a nest: Silly sums"));
  expect(screen.getAllByRole("menuitem")).toHaveLength(2);
  await user.click(await choose("Aina's nest"));
  await says("Silly sums is in Aina's nest.");
  expect(saved()).toEqual([{ route: COPY, body: { child_ids: [AINA.id] } }]);
});

test("without a child there's nothing to choose", async () => {
  const { user, saved } = openBank({
    family: [],
    games: [bankGame("Silly sums", { year: 1 })],
  });
  await user.click(await button("Keep it for later: Silly sums"));
  await says("Silly sums is yours now.");
  expect(saved()).toEqual([{ route: COPY, body: { child_ids: [] } }]);
});

test("if it doesn't work, the page says why, and nothing has changed", async () => {
  const gone = "This game isn't in the Games bank any more. Choose another one.";
  const { user } = openBank({
    games: [bankGame("Silly sums")],
    routes: { [COPY]: { status: 404, body: { detail: gone } } },
  });
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Aina's nest"));
  expect(await screen.findByRole("alert")).toHaveTextContent(gone);
  expect(await button("Put in a nest: Silly sums")).toBeVisible();
});

test("a yes that couldn't be saved is said beside the question, once, and it stays there", async () => {
  const { user } = openBank({
    games: [bankGame("Silly sums")],
    routes: { [COPY]: { status: 500, body: { detail: "Something went wrong." } } },
  });
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Both nests"));
  await user.click(await button("Put in both nests"));
  const alert = await screen.findByRole("alert");
  const question = screen.getByRole("group", { name: "Put it in both nests?" });
  expect(alert.closest("[data-held]")).toContainElement(question);
  // They can take their time to try again, or leave it.
  await pass(30_000);
  expect(screen.getByRole("group", { name: "Put it in both nests?" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

test("taken in another tab meanwhile, it says every nest the game is in", async () => {
  const copy = { ...bankGame("Silly sums"), id: "my-silly-sums" };
  const { user } = openBank({
    games: [bankGame("Silly sums")],
    routes: { [COPY]: { status: 200, body: { ...copy, shared_with: [AINA.id, DANISH.id] } } },
  });
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Danish's nest"));
  await says("Silly sums is in both nests.");
  // The way back is only for what they did here.
  expect(await button("Take it out again")).toBeVisible();
});

test("what happened is said on the shelf where it happened", async () => {
  const others = (names: string, good_now: boolean) =>
    names.split(" ").map((name) => bankGame(name, { good_now }));
  const { user } = openBank({
    games: [...others("One Two Three Four", true), ...others("Known Old Older Oldest", false)],
  });
  await user.click(await button("Put in a nest: Known"));
  await user.click(await choose("Aina's nest"));
  await says("Known is in Aina's nest.");
  const said = screen.getByText("Known is in", { exact: false, selector: "[role=status]" });
  expect(said.closest("section")).toHaveAccessibleName("More for Year 3");
});

test("the news stays in sight when the shelf it was on isn't there any more", async () => {
  const { user } = openBank({
    games: [bankGame("New sums", { good_now: true }), bankGame("Hard sums", { year: 6 })],
  });
  await user.click(await button("Put in a nest: New sums"));
  await user.click(await choose("Aina's nest"));
  await says("New sums is in Aina's nest.");
  await user.click(await link("Year 6"));
  expect(await link(/^Hard sums/)).toBeVisible();
  await says("New sums is in Aina's nest.");
  await user.click(await button("Take it out again"));
  await says("New sums is out of Aina's nest.");
});

test("another year chosen while a game is on its way still shows that year", async () => {
  let arrive: () => void = () => undefined;
  const late = new Promise<void>((resolve) => (arrive = resolve));
  const { user } = openBank({
    games: [bankGame("Silly sums"), bankGame("Hard sums", { year: 6 })],
    routes: {
      [COPY]: async () => {
        await late;
        return { status: 201, body: { ...bankGame("Silly sums"), shared_with: [AINA.id] } };
      },
    },
  });
  await user.click(await button("Put in a nest: Silly sums"));
  await user.click(await choose("Aina's nest"));
  await user.click(await link("Year 6"));
  arrive();
  await pass(50);
  expect(await link(/^Hard sums/)).toBeVisible();
  expect(screen.queryByRole("link", { name: /^Silly sums/ })).toBeNull();
});

/* Dragging. The nests aren't on this page, so small ones come to the bottom of the screen. */
const BAR: Record<string, DOMRect> = {
  [AINA.id]: new DOMRect(0, 700, 100, 60),
  both: new DOMRect(150, 700, 100, 60),
  [DANISH.id]: new DOMRect(300, 700, 100, 60),
};
beforeEach(() => {
  vi.stubGlobal("innerHeight", 768);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const place = this instanceof HTMLElement ? this.dataset.place : undefined;
    return (place && BAR[place]) || new DOMRect(200, 450, 92, 120);
  });
});
async function dragTo(name: RegExp, x: number, y: number) {
  const egg = await link(name);
  point("pointerDown", egg, { by: "mouse", x: 240, y: 500 });
  point("pointerMove", egg, { by: "mouse", x: 250, y: 500 });
  point("pointerMove", egg, { by: "mouse", x, y });
  const bar = document.querySelector("[data-nest-bar]")?.textContent;
  point("pointerUp", egg, { by: "mouse", x, y });
  await pass(0);
  return bar;
}

test("an egg can be dragged into a nest too", async () => {
  const { saved } = openBank({ games: [bankGame("Silly sums")] });
  expect(await dragTo(/^Silly sums/, 340, 720)).toBe("Aina's nestBoth nestsDanish's nest");
  await says("Silly sums is in Danish's nest.");
  expect(saved()).toEqual([{ route: COPY, body: { child_ids: [DANISH.id] } }]);
  // A drag never opens the game.
  expect(window.location.pathname).toBe("/bank");
});

test("dropped beside the nests it goes back, and over both the years are asked about", async () => {
  const { saved } = openBank({ games: [bankGame("Silly sums")] });
  await dragTo(/^Silly sums/, 600, 200);
  expect(saved()).toEqual([]);
  await dragTo(/^Silly sums/, 200, 720);
  expect(await screen.findByRole("group", { name: "Put it in both nests?" })).toBeVisible();
  expect(saved()).toEqual([]);
});

test("a game they have can't be dragged: it's in a nest, or waits for one, at home", async () => {
  openBank({ games: [bankGame("Silly sums", { yours: "my-silly-sums" })] });
  expect(await dragTo(/^Silly sums/, 340, 720)).toBeUndefined();
});
