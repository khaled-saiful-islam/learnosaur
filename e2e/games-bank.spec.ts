import { expect, test, type Locator, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause } from "./family";
import { giveSamples, playThrough, share, type Game } from "./games";
import { expectDarkWordsInTheSky, expectNothingCutOff, SCREENS, setTextSize } from "./looks";

/** The Games bank: ready-made games for every year, that a parent looks through and takes. */

const WIDTHS = [390, 768, 1024, 1440, 2560];
type InBank = { id: string; title: string; type: string };

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const says = (page: Page, text: string) =>
  expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();
const title = (page: Page) => page.getByRole("heading", { level: 1, name: "Games bank" });
const year = (page: Page, number: number) =>
  page
    .getByRole("navigation", { name: "Years" })
    .getByRole("link", { name: `Year ${String(number)}` });
const box = (page: Page) => page.getByRole("searchbox", { name: "Look for a word" });
const found = (page: Page) => page.getByRole("status").filter({ hasText: /^(\d+|No) games?$/ });
const eggs = (page: Page, shelf: string) =>
  page
    .getByRole("list", { name: shelf })
    .getByRole("link")
    .filter({ has: page.locator("b") });
const egg = (page: Page, name: string) =>
  page.getByRole("link", { name }).filter({ has: page.locator("b") });
const waysIn = (page: Page) => page.getByRole("link", { name: /^Games bank/ });

/** What the bank has, as its own API says. It has more than one page of its own. */
async function inTheBank(page: Page, asked: string) {
  const all: InBank[] = [];
  for (let number = 1, pages = 1; number <= pages; number++) {
    const reply = await page.request.get(`/api/bank?${asked}&page=${String(number)}`);
    const part = (await reply.json()) as { games: InBank[]; pages: number };
    pages = part.pages;
    all.push(...part.games);
  }
  return all;
}
const copies = async (page: Page, name: string) =>
  ((await (await page.request.get("/api/games")).json()) as Game[]).filter(
    (it) => it.title === name,
  );

async function newFamily(page: Page, children = [AINA, DANISH]) {
  await newParent(page);
  const ids = await addChildren(page, children);
  await page.goto("/parent");
  return ids;
}

/** A Year 3 game about numbers that a child sorts. The bank has some. */
async function sums(page: Page, aina: string) {
  const all = await inTheBank(page, `year=3&subject=maths&child_id=${aina}`);
  const game = all.find(({ type }) => type === "sort");
  if (!game) throw new Error("There's no Year 3 game to sort");
  const whole = (await (await page.request.get(`/api/bank/${game.id}`)).json()) as Game;
  return { ...whole, type: game.type };
}

test("a parent finds a game, plays it, puts it in a nest, and the child plays it", async ({
  page,
}) => {
  test.setTimeout(180_000); // Every question twice, at the pace of a child
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [aina = ""] = await newFamily(page);
  const game = await sums(page, aina);
  const left = async () => (await page.request.get("/api/builds/left")).text();
  const before = await left();

  await waysIn(page).click();
  await expect(title(page)).toBeFocused();
  await expect(year(page, 3)).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Good for Aina now" })).toBeVisible();
  await press(page, "Maths");
  await expect(page.getByRole("button", { name: "Maths", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await box(page).fill(game.title);
  // It asks when they pause.
  await expect(page).toHaveURL(/words=/);
  await egg(page, game.title).click();

  await expect(page.getByRole("heading", { level: 1, name: game.title })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Questions and answers" }).getByRole("listitem"),
  ).toHaveCount(game.content.type === "match" ? 0 : game.content.items.length);
  await press(page, "Play it");
  await playThrough(page, game);
  await expect(page.getByText("This is your own try, so it isn't counted.")).toBeVisible();
  await press(page, "Done");
  // Only a try: nothing is theirs yet.
  await expect(page.getByRole("button", { name: "Put in Aina's nest" })).toBeVisible();
  expect(await copies(page, game.title)).toEqual([]);

  await press(page, "Put in Aina's nest");
  await says(page, `${game.title} is in Aina's nest.`);
  expect(await copies(page, game.title)).toHaveLength(1);
  expect(await left()).toBe(before);

  // Back on the same shelf, with what they chose, the game is known.
  await press(page, "Back to the Games bank");
  await expect(box(page)).toHaveValue(game.title);
  await expect(page.getByRole("link", { name: `You have this one: ${game.title}` })).toBeVisible();
  await press(page, "Back to nests");
  await expect(page.getByRole("button", { name: /Aina.*Year 3, 1 game/ })).toBeVisible();

  await pause(page);
  await press(page, "Children's area");
  await enterAs(page, AINA);
  await pause(page); // The egg stands where the last key of the PIN was.
  await page.getByRole("button", { name: `${game.title}, Maths. New` }).click();
  await playThrough(page, game);
  await expect(page.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
});

test("taking the same game twice, even in two tabs, gives one", async ({ page, context }) => {
  const [aina = "", danish = ""] = await newFamily(page);
  const { title: name } = await sums(page, aina);
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.goto(`/bank#child=${aina}&words=${encodeURIComponent(name)}`);
    await expect(tab.getByRole("button", { name: `Put in a nest: ${name}` })).toBeVisible();
  }
  for (const [tab, child, where] of [
    [page, "Aina", "Aina's nest"],
    // The other tab didn't know yet. So it says where the game is, and not only what it did.
    [other, "Danish", "both nests"],
  ] as const) {
    await tab.getByRole("button", { name: `Put in a nest: ${name}` }).click();
    await tab.getByRole("menuitem", { name: `${child}'s nest` }).click();
    await says(tab, `${name} is in ${where}.`);
  }
  const mine = await copies(page, name);
  expect(mine).toHaveLength(1);
  expect(mine[0]?.shared_with.toSorted()).toEqual([aina, danish].toSorted());
  await other.close();
});

test("taken into both nests, taken out again, and put back", async ({ page }) => {
  const ids = await newFamily(page);
  const { title: name } = await sums(page, ids[0] ?? "");
  await page.goto(`/bank#words=${encodeURIComponent(name)}`);
  await page.getByRole("button", { name: `Put in a nest: ${name}` }).click();
  await page.getByRole("menuitem", { name: "Both nests" }).click();
  const question = page.getByRole("group", { name: "Put it in both nests?" });
  await expect(question).toContainText("Aina is in Year 3, and Danish is in Year 5.");
  await expectNothingCutOff(page);
  await question.getByRole("button", { name: "Put in both nests" }).click();
  await says(page, `${name} is in both nests.`);
  expect((await copies(page, name))[0]?.shared_with).toHaveLength(2);

  await press(page, "Take it out again");
  await says(page, `${name} is out of both nests. It's waiting for a nest on your home page.`);
  await expectNothingCutOff(page);
  expect((await copies(page, name))[0]?.shared_with).toEqual([]);
  await press(page, "Put it back");
  await says(page, `${name} is in both nests.`);
  expect((await copies(page, name))[0]?.shared_with.toSorted()).toEqual(ids.toSorted());
});

test("nobody but a parent sees the bank", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [aina = ""] = await newFamily(page);
  const { id, title: name } = await sums(page, aina);
  const ways = ["", `/${id}`, `/${id}/round`];
  await press(page, "Children's area");
  await enterAs(page, AINA);
  await expect(page.getByRole("heading", { name: "Hi Aina!" })).toBeVisible();
  for (const way of ways)
    expect((await page.request.get(`/api/bank${way}`)).ok(), `a child, ${way}`).toBe(false);
  const copy = { data: { child_ids: [aina] } };
  expect((await page.request.post(`/api/bank/${id}/copy`, copy)).ok()).toBe(false);
  for (const path of ["/bank", `/bank/game#${id}`, `/bank/play#${id}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Welcome back" }), path).toBeVisible();
    await expect(page.getByText(name)).toHaveCount(0);
  }

  const stranger = await browser.newPage();
  for (const way of ways)
    expect((await stranger.request.get(`/api/bank${way}`)).status(), `nobody, ${way}`).toBe(401);
  await stranger.goto("/bank");
  await expect(stranger).toHaveURL(/\/sign-in/);
  await stranger.close();
});

test("every game of every year is on its shelf once, with one way to go on", async ({ page }) => {
  test.setTimeout(120_000);
  const [aina = ""] = await newFamily(page);
  await page.goto("/bank");
  for (const number of [1, 2, 4, 5, 6]) {
    const all = await inTheBank(page, `year=${String(number)}&child_id=${aina}`);
    expect(all.length).toBeGreaterThan(12);
    await year(page, number).click();
    const name = `Year ${String(number)} games`;
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect(found(page)).toHaveText(`${String(all.length)} games`);
    const next = page.getByRole("button", { name: "Next", exact: true });
    const now = async () => (await eggs(page, name).locator("b").allTextContents()).join("|");
    const seen = [await now()];
    while ((await next.count()) > 0 && (await next.getAttribute("aria-disabled")) !== "true") {
      await next.click();
      await expect.poll(now).not.toBe(seen.at(-1));
      seen.push(await now());
    }
    // In the order the server gives them
    expect(seen.join("|").split("|")).toEqual(all.map((it) => it.title));
  }
});

test("what they chose is still there after a game, after a reload, and in a link", async ({
  page,
}) => {
  await newFamily(page);
  await waysIn(page).click();
  await year(page, 5).click();
  await expect(page.getByRole("heading", { name: "Year 5 games" })).toBeVisible();
  await press(page, "Maths");
  await expect(found(page)).toHaveText(/^\d+ games?$/);
  const next = page.getByRole("button", { name: "Next", exact: true });
  await expect(next).toBeVisible();
  const now = async () =>
    (await eggs(page, "Year 5 games").locator("b").allTextContents()).join("|");
  const first = await now();
  await next.click();
  await expect.poll(now).not.toBe(first);
  const second = await now();

  await pause(page);
  await eggs(page, "Year 5 games").first().click();
  await expect(page.getByRole("list", { name: "Questions and answers" })).toBeVisible();
  await page.goBack();
  await expect.poll(now).toBe(second);
  await page.reload();
  await expect.poll(now).toBe(second);

  const link = page.url();
  await page.goto("/parent");
  await page.goto(link);
  await expect(year(page, 5)).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "Maths", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("nothing found: they can see everything again, or make that game", async ({ page }) => {
  await newFamily(page);
  await page.goto("/bank");
  await box(page).fill("unicorn");
  await expect(page.getByRole("heading", { name: "Nothing like that for Year 3" })).toBeVisible();
  await expect(box(page)).toBeFocused();
  await expectNothingCutOff(page, WIDTHS);
  await press(page, "Show every Year 3 game");
  await expect(box(page)).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Good for Aina now" })).toBeVisible();
  await box(page).fill("unicorn");
  await press(page, "Make a game about “unicorn”");
  await expect(page.getByRole("textbox")).toHaveValue("unicorn");
});

/** The longest name there can be, and one without a place to break */
const LONG = [
  [AINA, DANISH],
  [
    { ...AINA, nickname: "Maximiliana-Sophia" },
    { ...DANISH, nickname: "W".repeat(30) },
  ],
  [{ ...AINA, nickname: "Abdul Rahman Hakimi" }],
];
for (const [i, children] of LONG.entries())
  test(`nothing is cut off at any width, family ${String(i + 1)}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const [aina = ""] = await newFamily(page, children);
    const { id, title: name } = await sums(page, aina);
    for (const path of ["/bank", "/bank#year=6", `/bank/game#${id}`, "/parent"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
      for (const percent of [100, 200]) {
        await setTextSize(page, percent);
        await expectNothingCutOff(page, WIDTHS);
      }
    }
    // One word of its name: a box to type in can't wrap its words, so it scrolls them.
    const word = name.split(" ").toSorted((a, b) => b.length - a.length)[0] ?? "";
    await page.goto(`/bank#words=${encodeURIComponent(word)}`);
    await page.getByRole("button", { name: `Put in a nest: ${name}` }).click();
    await page.getByRole("menuitem").first().click();
    await expect(page.getByRole("button", { name: "Take it out again" })).toBeVisible();
    for (const percent of [100, 200]) {
      await setTextSize(page, percent);
      await expectNothingCutOff(page, WIDTHS);
    }
  });

test("dark words stand in the sky, whatever the size of the text", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [aina = ""] = await newFamily(page);
  const { id } = await sums(page, aina);
  for (const path of ["/bank", `/bank/game#${id}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    await expectDarkWordsInTheSky(page, [...SCREENS, [2560, 1320]]);
  }
});

test("the way in is on the first screen, and Make a game stays the first thing", async ({
  page,
}) => {
  const ids = await newFamily(page);
  await expect(page.getByRole("region", { name: "Or start with a ready-made game" })).toBeVisible();
  const games = await giveSamples(page);
  for (const areShared of [false, true]) {
    if (areShared) for (const game of games) await share(page, game, ids);
    await page.goto("/parent");
    const waiting = page.getByRole("region", { name: "Waiting for a nest" });
    await expect(waiting).toBeVisible();
    for (const [width, height] of [
      [1440, 900],
      [2560, 1320],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const what of [page.getByRole("link", { name: "Make a game" }), waiting, waysIn(page)])
        await expect(what, `at ${String(width)} px`).toBeInViewport({ ratio: 1 });
    }
  }
});

/** Go on with Tab until it has the focus. */
async function tabTo(page: Page, what: Locator) {
  for (let i = 0; i < 80; i++) {
    if (await what.evaluate((it) => it === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never gets there");
}

test("with only a keyboard: find a game, take it, and take it out", async ({ page }) => {
  const [aina = ""] = await newFamily(page);
  const { title: name } = await sums(page, aina);
  await tabTo(page, waysIn(page));
  await page.keyboard.press("Enter");
  await expect(title(page)).toBeFocused();
  await tabTo(page, year(page, 5));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Year 5 games" })).toBeVisible();
  // They're still where they were, not at the top again.
  await expect(year(page, 5)).toBeFocused();
  await year(page, 3).focus();
  await page.keyboard.press("Enter");
  await tabTo(page, page.getByRole("button", { name: "Maths", exact: true }));
  await page.keyboard.press("Space");
  await tabTo(page, box(page));
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
  const put = page.getByRole("button", { name: `Put in a nest: ${name}` });
  await expect(found(page)).toHaveText(/^\d+ games?$/);
  await expect(put).toBeVisible();
  await tabTo(page, put);
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Danish's nest" })).toBeFocused();
  await page.keyboard.press("Enter");
  await says(page, `${name} is in Danish's nest.`);
  // The button they pressed is gone, so they go on from the news. The way back comes next.
  await expect(page.getByRole("status").filter({ hasText: "is in Danish's nest" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Take it out again" })).toBeFocused();
  await page.keyboard.press("Enter");
  await says(page, `${name} is out of Danish's nest.`);
});

test("an egg can be dragged into a nest", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Dragging with a finger is the same code as on the home page.");
  const [aina = "", danish = ""] = await newFamily(page);
  const { title: name } = await sums(page, aina);
  await page.goto(`/bank#words=${encodeURIComponent(name)}`);
  const picture = egg(page, name).locator("[data-egg]");
  await picture.scrollIntoViewIfNeeded();
  const from = await picture.boundingBox();
  if (!from) throw new Error("There's no egg");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + from.height / 2 - 10, { steps: 3 });
  const nest = page.locator(`[data-nest-bar] [data-place="${danish}"]`);
  await expect(nest).toBeVisible();
  await pause(page); // It comes up from below.
  const to = await nest.boundingBox();
  if (!to) throw new Error("There's no nest");
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await expect(nest).toHaveAttribute("data-target", "over");
  await page.mouse.up();
  await says(page, `${name} is in Danish's nest.`);
  await expect(page).toHaveURL(/\/bank/);
  expect((await copies(page, name))[0]?.shared_with).toEqual([danish]);
});
