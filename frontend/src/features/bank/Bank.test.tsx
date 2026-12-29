import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { bankGame, many, openBank } from "../../test/bank";
import { pass } from "../../test/clock";
import { AINA, DANISH } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { me, offering, OFFERED } from "../../test/server";
import { madeUp } from "../../test/syllabus";

/** The page of the Games bank: which year, for whom, and what's found (BANK-1, BANK-3, BANK-4). */

const title = () => screen.findByRole("heading", { level: 1, name: "Games bank" });
const link = (name: string | RegExp) => screen.findByRole("link", { name });
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const region = (name: string) => screen.getByRole("region", { name });
const shelf = (name: string) => screen.findByRole("list", { name });
const titlesOn = async (name: string) =>
  within(await shelf(name))
    .getAllByRole("link")
    .map((it) => it.querySelector("b")?.textContent)
    .filter(Boolean);
const yearNow = () =>
  within(screen.getByRole("navigation", { name: "Years" })).getByRole("link", { current: "page" });
const box = () => screen.findByRole("searchbox", { name: "Look for a word" });

test("it opens on the year of the child whose nest was open, and for that child", async () => {
  const games = [bankGame("Aina's sums"), bankGame("Danish's sums", { year: 5 })];
  const { asked } = openBank({ address: `/bank#child=${DANISH.id}`, games });
  expect(await title()).toHaveFocus();
  expect(document.title).toBe("Games bank | Learnosaur");
  expect(yearNow()).toHaveAccessibleName("Year 5");
  expect(await link("Danish, Year 5")).toHaveAttribute("aria-current", "true");
  expect(await titlesOn("Year 5 games")).toEqual(["Danish's sums"]);
  expect(asked()).toEqual(["year=5&child_id=d2&page=1"]);
});

test.each(["/bank", "/bank#child=somebody-else"])(
  "from %s it opens for the first child",
  async (address) => {
    openBank({ address, games: [bankGame("Silly sums")] });
    await title();
    expect(yearNow()).toHaveAccessibleName("Year 3");
    expect(await titlesOn("Year 3 games")).toEqual(["Silly sums"]);
  },
);

test("another child is one tap, with their own year and what's good for them", async () => {
  const games = [bankGame("Aina's sums"), bankGame("Danish's sums", { year: 5, good_now: true })];
  const { user } = openBank({ address: "/bank#subject=maths", games });
  await title();
  await user.click(await link("Danish, Year 5"));
  expect(await titlesOn("Good for Danish now")).toEqual(["Danish's sums"]);
  expect(yearNow()).toHaveAccessibleName("Year 5");
  // What they were looking for stays.
  expect(await button("Maths")).toHaveAttribute("aria-pressed", "true");
  expect(await title()).toBeVisible();
});

test("any other year is one tap, and the page says whose year it isn't", async () => {
  const games = [bankGame("Sums", { good_now: true }), bankGame("Hard sums", { year: 6 })];
  const { user } = openBank({ games });
  await title();
  const years = within(screen.getByRole("navigation", { name: "Years" }));
  expect(years.getAllByRole("link").map((it) => it.textContent)).toEqual(
    [1, 2, 3, 4, 5, 6].map((year) => `Year ${String(year)}`),
  );
  await user.click(years.getByRole("link", { name: "Year 6" }));
  expect(await titlesOn("Year 6 games")).toEqual(["Hard sums"]);
  expect(yearNow()).toHaveAccessibleName("Year 6");
  expect(region("Year 6 games")).toHaveTextContent(/Aina is in Year 3\./);
  expect(window.location.hash).toBe("#child=a1&year=6");
  // One tap back to Aina's own year
  const aina = await link("Aina, Year 3");
  expect(aina).not.toHaveAttribute("aria-current");
  await user.click(aina);
  expect(await titlesOn("Good for Aina now")).toEqual(["Sums"]);
  expect(region("Good for Aina now")).not.toHaveTextContent(/is in Year/);
});

test("a subject and a level are one tap each, and off again with another", async () => {
  const games = [
    bankGame("Easy sums"),
    bankGame("Hard sums", { level: "advanced" }),
    bankGame("Hard words", { subject: "english", level: "advanced" }),
  ];
  const { user } = openBank({ games });
  await title();
  for (const name of ["Maths", "English", "Easy", "Medium", "Advanced"])
    expect(await button(name)).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByText("3 games")).toBeVisible();

  await user.click(await button("Advanced"));
  await waitFor(async () => {
    expect(await titlesOn("Year 3 games")).toEqual(["Hard sums", "Hard words"]);
  });
  await user.click(await button("English"));
  expect(await screen.findByText("1 game")).toBeVisible();
  expect(await titlesOn("Year 3 games")).toEqual(["Hard words"]);
  expect(window.location.hash).toBe("#child=a1&subject=english&level=advanced");
  // Another one takes its place.
  await user.click(await button("Maths"));
  await waitFor(async () => {
    expect(await titlesOn("Year 3 games")).toEqual(["Hard sums"]);
  });
  expect(await button("English")).toHaveAttribute("aria-pressed", "false");
  await pass(600); // Sooner it would be a double tap.
  await user.click(await button("Maths"));
  await user.click(await button("Advanced"));
  expect(await screen.findByText("3 games")).toBeVisible();
});

test("with one subject there's none to choose", async () => {
  openBank({ games: many(2), routes: { [OFFERED]: offering("maths") } });
  await title();
  expect(await button("Easy")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Maths" })).not.toBeInTheDocument();
});

test("a subject that's switched off can't be asked for in the address either", async () => {
  openBank({ address: "/bank#subject=science", games: many(2) });
  await title();
  expect(await screen.findByText("2 games")).toBeVisible();
});

test("a word is looked for when they pause, not at every letter", async () => {
  const { user, asked } = openBank({
    games: [bankGame("Dino steps"), bankGame("Silly sums")],
  });
  await title();
  const before = asked().length;
  await user.type(await box(), "dino");
  expect(asked()).toHaveLength(before);
  await pass(500);
  expect(asked().slice(before)).toEqual(["year=3&child_id=a1&search=dino&page=1"]);
  expect(await titlesOn("Year 3 games")).toEqual(["Dino steps"]);
  expect(await box()).toHaveFocus();
  expect(window.location.hash).toBe("#child=a1&words=dino");

  await user.click(await button("Clear the word"));
  expect(await box()).toHaveValue("");
  expect(await box()).toHaveFocus();
  expect(await titlesOn("Year 3 games")).toEqual(["Dino steps", "Silly sums"]);
});

test("Enter doesn't wait, and only spaces are no word", async () => {
  const { user, asked } = openBank({ games: [bankGame("Dino steps")] });
  await title();
  await user.type(await box(), "steps{Enter}");
  expect(asked().at(-1)).toContain("search=steps");
  await user.clear(await box());
  await user.type(await box(), "   ");
  await pass(500);
  expect(asked().at(-1)).not.toContain("search");
});

test("what's good for the child now comes first, on a shelf of its own", async () => {
  openBank({
    games: [
      ...many(4),
      bankGame("New to her", { good_now: true, level: "medium" }),
      ...many(3, { good_now: true }).map((it) => ({ ...it, id: `new-${it.id}` })),
    ],
  });
  await title();
  await shelf("Good for Aina now");
  const shelves = screen.getAllByRole("heading", { level: 2 }).map((it) => it.textContent);
  expect(shelves.slice(0, 2)).toEqual(["Good for Aina now", "More for Year 3"]);
  // Two are on a page here.
  expect(await titlesOn("Good for Aina now")).toEqual(["New to her", "Game 1"]);
  expect(await titlesOn("More for Year 3")).toEqual(["Game 1", "Game 2"]);
  expect(await link(/^New to her/)).toHaveTextContent("New to her Fractions, Medium");
});

test("a shelf is never there for only one egg: then all games share one", async () => {
  const { user } = openBank({
    games: [
      bankGame("Known already"),
      ...many(2, { good_now: true }),
      bankGame("First words", { good_now: true, subject: "english" }),
    ],
  });
  expect(await titlesOn("Year 3 games")).toEqual(["Game 1", "Game 2"]);
  expect(region("Year 3 games")).toHaveTextContent(/The first 3 are good for Aina now\./);
  expect(screen.queryByRole("list", { name: "Good for Aina now" })).not.toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "More for Year 3" })).not.toBeInTheDocument();
  await user.click(await button("Next"));
  expect(await titlesOn("Year 3 games")).toEqual(["First words", "Known already"]);
});

test("if only one of them is good now, it says so", async () => {
  openBank({ games: [bankGame("Known already"), bankGame("New sums", { good_now: true })] });
  expect(await titlesOn("Year 3 games")).toEqual(["New sums", "Known already"]);
  expect(region("Year 3 games")).toHaveTextContent(/The first one is good for Aina now\./);
});

test("all games of a year stand on one shelf, with only one way to go on", async () => {
  const { asked } = openBank({ games: many(30) });
  await title();
  expect(await screen.findByText(/^1 to 2 of/)).toHaveTextContent("1 to 2 of 30");
  expect(asked().map((it) => it.at(-1))).toEqual(["1", "2", "3"]);
  expect(screen.getAllByRole("button", { name: /Next|Previous|More|Older|Newer/ })).toHaveLength(2);
  expect(await button("Next")).toBeVisible();
});

test("Back from a game leads to the same shelf, with everything they chose", async () => {
  const { user } = openBank({ games: many(9), address: "/bank#child=a1&level=easy" });
  await title();
  await user.click(await button("Next"));
  await user.click(await button("Next"));
  expect(await titlesOn("Year 3 games")).toEqual(["Game 5", "Game 6"]);
  await user.click(await link(/^Game 6/));
  expect(await screen.findByRole("heading", { level: 1, name: "Game 6" })).toBeVisible();
  expect(window.location.pathname + window.location.hash).toBe("/bank/game#game-6");
  await user.click(await button("Back to the Games bank"));
  await title();
  expect(await titlesOn("Year 3 games")).toEqual(["Game 5", "Game 6"]);
  expect(await button("Easy")).toHaveAttribute("aria-pressed", "true");
  // Something else to look for starts at its beginning.
  await user.click(await button("Easy"));
  await waitFor(async () => {
    expect(await titlesOn("Year 3 games")).toEqual(["Game 1", "Game 2"]);
  });
});

test("a game they have already says so, and leads to their own", async () => {
  const { user } = openBank({
    games: [bankGame("Silly sums", { yours: "my-silly-sums" })],
    routes: {
      "GET /api/games/my-silly-sums": {
        body: {
          ...bankGame("Silly sums"),
          ...{ id: "my-silly-sums", shared_with: [], listen: false },
          content: { type: "sort", groups: [], items: [] },
        },
      },
    },
  });
  await title();
  expect(screen.queryByRole("button", { name: /Put in a nest/ })).not.toBeInTheDocument();
  expect(await link(/^Silly sums/)).toHaveAttribute("href", "/game#my-silly-sums");
  await user.click(await link("You have this one: Silly sums"));
  expect(await screen.findByRole("heading", { level: 1, name: "Silly sums" })).toBeVisible();
  expect(window.location.pathname + window.location.hash).toBe("/game#my-silly-sums");
  await user.click(await button("Back to the Games bank"));
  expect(await title()).toBeVisible();
});

test("nothing found: the page says so, and shows all of the year again", async () => {
  const { user } = openBank({ games: many(3), address: "/bank#subject=english&words=unicorn" });
  await title();
  expect(
    await screen.findByRole("heading", { level: 2, name: "Nothing like that for Year 3" }),
  ).toBeVisible();
  expect(screen.getByText("No games")).toBeVisible();
  await user.click(await button("Show every Year 3 game"));
  expect(await titlesOn("Year 3 games")).toEqual(["Game 1", "Game 2"]);
  expect(await box()).toHaveValue("");
  expect(await button("English")).toHaveAttribute("aria-pressed", "false");
});

/** What the page where they make a game asks for */
const MAKING = {
  "GET /api/syllabus/maths?year=3": { body: madeUp(3) },
  "GET /api/syllabus/english?year=3": { body: madeUp(3, "english") },
  "GET /api/builds/left": { body: { left: 7, next_at: "2099-01-01T09:20:00Z" } },
};

test("nothing found: they can make a game about it", async () => {
  const { user } = openBank({
    games: many(3),
    address: "/bank#subject=english&level=easy&words=unicorn",
    routes: MAKING,
  });
  await user.click(await button("Make a game about “unicorn”"));
  expect(window.location.pathname + window.location.hash).toBe("/make#a1");
  expect(await screen.findByRole("textbox")).toHaveValue("unicorn");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/English.*Aina.*Easy/);
});

test("without a word to look for, the subject and level they chose come along", async () => {
  const { user } = openBank({
    games: [],
    address: "/bank#subject=english&level=easy",
    routes: MAKING,
  });
  expect(await screen.findByText(/^Try another subject, level or year/)).toBeVisible();
  await user.click(await button("Make a game for Aina"));
  expect(window.location.pathname + window.location.hash).toBe("/make#a1");
  expect(await screen.findByRole("textbox")).toHaveValue("");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/English.*Aina.*Easy/);
});

test("below the shelves too, what they chose comes along", async () => {
  // They had started another game before.
  sessionStorage.clear();
  const { user } = openBank({
    games: many(3),
    address: "/bank#subject=english&level=easy",
    routes: MAKING,
  });
  expect(await title()).toBeVisible();
  await user.click(await button("Make a game for Aina"));
  expect(window.location.pathname + window.location.hash).toBe("/make#a1");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/English.*Aina.*Easy/);
});

test("an empty year: they can make any game", async () => {
  const { user } = openBank({ games: [], routes: MAKING });
  await user.click(await link("Make a game for Aina"));
  expect(window.location.pathname + window.location.hash).toBe("/make#a1");
});

test("a year without games is no mistake of theirs", async () => {
  openBank({ games: [] });
  expect(
    await screen.findByRole("heading", { level: 2, name: "No Year 3 games yet" }),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: /Show every/ })).not.toBeInTheDocument();
});

test("without children it opens on Year 1", async () => {
  openBank({ family: [], games: [bankGame("First sums", { year: 1 })] });
  await title();
  expect(yearNow()).toHaveAccessibleName("Year 1");
  expect(await titlesOn("Year 1 games")).toEqual(["First sums"]);
  expect(screen.queryByRole("link", { name: /Make a game/ })).not.toBeInTheDocument();
});

test("without internet the page says so, and tries again", async () => {
  const { user } = openBank({
    routes: {
      "GET /api/bank?*": [
        { status: 500, body: {} },
        { body: { games: many(1), page: 1, pages: 1, total: 1 } },
      ],
    },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(/Something went wrong/);
  // What they can choose is still there.
  expect(await link("Year 4")).toBeVisible();
  await user.click(await button("Try again"));
  expect(await titlesOn("Year 3 games")).toEqual(["Game 1"]);
});

test("a list of which one part doesn't come isn't shown as if it were all", async () => {
  openBank({
    routes: {
      "GET /api/bank?year=3&child_id=a1&page=1": {
        body: { games: many(12), page: 1, pages: 2, total: 13 },
      },
      "GET /api/bank?*": { status: 503, body: {} },
    },
  });
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByRole("list", { name: "Year 3 games" })).not.toBeInTheDocument();
});

test("a slow answer for what they no longer look for changes nothing", async () => {
  const reply = (name: string) => ({
    body: { games: [bankGame(name)], page: 1, pages: 1, total: 1 },
  });
  let arrive: () => void = () => undefined;
  const late = new Promise<void>((resolve) => (arrive = resolve));
  const { user } = openBank({
    routes: {
      "GET /api/bank?year=3&child_id=a1&page=1": reply("All"),
      "GET /api/bank?year=3&child_id=a1&level=easy&page=1": async () => {
        await late;
        return reply("Only easy");
      },
      "GET /api/bank?year=3&child_id=a1&level=medium&page=1": reply("Only medium"),
    },
  });
  await title();
  await user.click(await button("Easy"));
  // The old ones stay until then, so the page doesn't jump. They can't be taken for the answer.
  expect(screen.getByText("All").closest("[aria-busy=true]")).not.toBeNull();
  await user.click(await button("Medium"));
  expect(await screen.findByText("Only medium")).toBeVisible();
  await act(async () => {
    arrive();
    await late;
  });
  await pass(50);
  expect(screen.getByText("Only medium").closest("[aria-busy=true]")).toBeNull();
  expect(screen.queryByText("Only easy")).not.toBeInTheDocument();
});

test("coming back to the page asks again", async () => {
  const { asked } = openBank({ games: many(1) });
  await title();
  expect(asked()).toHaveLength(1);
  lookAgain();
  await pass(0);
  expect(asked()).toHaveLength(2);
});

test("only a parent gets in", async () => {
  openBank({ routes: { "GET /api/me": me("device") } });
  expect(await screen.findByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
  expect(screen.queryByText("Games bank")).not.toBeInTheDocument();
});

test("a guest has to sign in first", async () => {
  openBank({ routes: { "GET /api/me": me("guest") } });
  await waitFor(() => {
    expect(window.location.pathname).toBe("/sign-in");
  });
});

test("it's for the only child, whose name stands there all the same", async () => {
  openBank({ family: [AINA], games: many(1) });
  await title();
  expect(await link("Aina, Year 3")).toHaveAttribute("aria-current", "true");
});
