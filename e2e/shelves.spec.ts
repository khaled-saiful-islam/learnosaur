import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, newParent, pause } from "./family";
import { gameCalled, share, type Game } from "./games";
import { expectNothingCutOff, setTextSize } from "./looks";

/** The parent's shelves: their pages, and moving eggs into nests with a mouse, a finger or keys. */

const WIDTHS = [390, 768, 1024, 1440, 2560];
const TWIN = { ...DANISH, year: 3 };

/** A family with fourteen games: the ten samples, and four of them once more. */
async function newFamily(page: Page, children = [AINA, TWIN]) {
  await newParent(page);
  const ids = await addChildren(page, children);
  const list = async () => (await (await page.request.get("/api/games")).json()) as Game[];
  for (let i = 0; i < 2; i++)
    expect((await page.request.post("/api/test/samples")).status()).toBe(204);
  for (const { id } of (await list()).slice(0, 6))
    expect((await page.request.delete(`/api/games/${id}`)).ok()).toBe(true);
  const games = await list();
  expect(games).toHaveLength(14);
  await page.goto("/parent");
  await expect(shelf(page).getByRole("link").first()).toBeVisible();
  return { ids, games };
}

const waiting = (page: Page) => page.getByRole("region", { name: "Waiting for a nest" });
const shelf = (page: Page) => page.getByRole("list", { name: "Waiting for a nest" });
const titles = async (page: Page) =>
  (await shelf(page).getByRole("link").locator("b").allTextContents()).join("|");
const range = (page: Page) =>
  waiting(page)
    .getByRole("status")
    .filter({ hasText: /\d+ of/ });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const says = (page: Page, text: string) =>
  expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();
const nest = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name}.*Year`) });

async function middleOf(what: Locator) {
  const box = await what.boundingBox();
  if (!box) throw new Error("It isn't on the page");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
/** How far down the page it is, wherever the page is scrolled to */
const topOf = (what: Locator) =>
  what.evaluate((it) => Math.round(it.getBoundingClientRect().top + window.scrollY));

test("fourteen games are on pages, and nothing below them moves", async ({ page }) => {
  const { games } = await newFamily(page);
  const all = games.map(({ title }) => title);
  const below = page.getByRole("heading", { level: 2, name: "Aina" });
  const first = await titles(page);
  const each = first.split("|").length;
  expect(each).toBeGreaterThan(3);
  expect(first).toBe(all.slice(0, each).join("|"));
  await expect(range(page)).toHaveText(`1 to ${String(each)} of 14`);
  await expect(page.getByRole("button", { name: "Newer" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );

  const top = await topOf(below);
  const older = page.getByRole("button", { name: "Older" });
  const seen = [first];
  while ((await older.getAttribute("aria-disabled")) !== "true") {
    await older.click();
    await expect(older).toBeFocused();
    await expect.poll(() => titles(page)).not.toBe(seen.at(-1));
    seen.push(await titles(page));
    expect(await topOf(below)).toBe(top);
  }
  // Every game once, the newest first
  expect(seen.join("|")).toBe(all.join("|"));
  await expect(range(page)).toHaveText(/14 of\s14$/);
  await press(page, "Newer");
  await expect.poll(() => titles(page)).toBe(seen.at(-2));

  // Look at a game, and come back to the same page of the shelf.
  await pause(page);
  await shelf(page).getByRole("link").first().click();
  await expect(page.getByRole("list", { name: "Questions and answers" })).toBeVisible();
  await press(page, "Back to nests");
  await expect.poll(() => titles(page)).toBe(seen.at(-2));
  await page.reload();
  await expect.poll(() => titles(page)).toBe(seen.at(-2));
});

test("whole eggs only: none is cut in half at any width, also with large text", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { ids, games } = await newFamily(page);
  await share(page, gameCalled(games, "Rounding nests"), ids);
  await page.reload();
  await expect(nest(page, "Aina")).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, WIDTHS);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(
          async () =>
            shelf(page)
              .getByRole("link")
              .evaluateAll((eggs) =>
                eggs.every((egg) => {
                  const { left, right } = egg.getBoundingClientRect();
                  return left >= 0 && right <= document.documentElement.clientWidth;
                }),
              ),
          { message: `${String(width)} px, text at ${String(percent)}%` },
        )
        .toBe(true);
    }
  }
});

test("on the first screen a parent sees the nests and the whole shelf", async ({ page }) => {
  await newFamily(page);
  for (const [width, height] of [
    [1440, 900],
    [2560, 1320],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const what of [
      nest(page, "Aina"),
      nest(page, "Danish"),
      page.getByRole("link", { name: "Make a game" }),
      waiting(page),
      range(page),
    ])
      await expect(what, `at ${String(width)} px`).toBeInViewport({ ratio: 1 });
  }
});

/** Every word on a sign or in the bar is on the screen, whatever the names are. */
const signsOffThePage = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-place] .cut, [data-nest-bar] li")]
      .filter((sign) => sign.checkVisibility({ visibilityProperty: true }))
      .filter((sign) => {
        const { left, right } = sign.getBoundingClientRect();
        const isWide = sign.scrollWidth > sign.clientWidth + 1;
        return isWide || left < 0 || right > document.documentElement.clientWidth;
      })
      .map((sign) => sign.textContent),
  );

for (const names of [["Maximiliana-Sophia"], ["Maximiliana-Sophia", "Abdul Rahman Hakimi"]])
  test(`long names fit, for ${names.length > 1 ? "two children" : "an only child"}`, async ({
    page,
    hasTouch,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const [one = AINA, two = DANISH] = [AINA, DANISH].map((child, i) => ({
      ...child,
      nickname: names[i] ?? "",
    }));
    await newFamily(page, names.length > 1 ? [one, two] : [one]);
    for (const percent of [100, 200]) {
      await setTextSize(page, percent);
      await expectNothingCutOff(page, WIDTHS);
    }
    await setTextSize(page, 100);
    if (hasTouch) return;
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await pickUp(page, shelf(page).getByRole("link").first());
      expect(await signsOffThePage(page), `at ${String(width)} px`).toEqual([]);
      await expectNothingSideways(page);
      await page.keyboard.press("Escape");
      await page.mouse.up();
    }
  });

/** Press on it, and take it with the mouse. It isn't let go yet. */
async function pickUp(page: Page, egg: Locator) {
  await egg.locator("[data-egg]").scrollIntoViewIfNeeded();
  const { x, y } = await middleOf(egg.locator("[data-egg]"));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y - 10, { steps: 3 });
  await expect(page.getByTestId("flying-egg")).toBeVisible();
}
async function carryTo(page: Page, what: Locator) {
  const { x, y } = await middleOf(what);
  await page.mouse.move(x, y, { steps: 8 });
}

test.describe("with a mouse", () => {
  test.skip(({ hasTouch }) => hasTouch, "A phone has no mouse.");

  test("an egg is dragged into a nest, into both, and back again", async ({ page }) => {
    const { ids, games } = await newFamily(page);
    const [title = "", second = ""] = games.map((game) => game.title);
    const egg = (name: string) => shelf(page).getByRole("link", { name: new RegExp(`^${name}`) });
    const sharedWith = async (i: number) =>
      ((await (await page.request.get(`/api/games/${games[i]?.id ?? ""}`)).json()) as Game)
        .shared_with;

    await pickUp(page, egg(title).first());
    await expect(page.getByText("Put in both nests")).toBeVisible();
    await expect(page.getByText("Put in Aina's nest")).toBeVisible();
    await expectNothingSideways(page);
    await carryTo(page, page.locator(`[data-place="${ids[0] ?? ""}"]`));
    await page.mouse.up();
    await says(page, `${title} is in Aina's nest.`);
    await expect(nest(page, "Aina")).toHaveAccessibleName(/1 game$/);
    await expect(page.getByTestId("flying-egg")).toHaveCount(0);
    await expect(page).toHaveURL(/\/parent/);
    expect(await sharedWith(0)).toEqual([ids[0]]);

    await press(page, "Take it out again");
    await says(page, `${title} is out of Aina's nest.`);
    expect(await sharedWith(0)).toEqual([]);
    // If the button was still sliding in, Playwright has scrolled to press it. The nests are above.
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });

    // Dropped on the grass, it goes back.
    await pickUp(page, egg(second).first());
    await page.mouse.move(8, 500, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByTestId("flying-egg")).toHaveCount(0);
    await expect(egg(second).first()).toBeVisible();
    // And so it does with Escape, even over a nest.
    await pickUp(page, egg(second).first());
    await carryTo(page, page.locator(`[data-place="${ids[0] ?? ""}"]`));
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("flying-egg")).toHaveCount(0);
    await page.mouse.up();
    expect(await sharedWith(1)).toEqual([]);

    await pickUp(page, egg(second).first());
    await carryTo(page, page.locator('[data-place="both"]'));
    await page.mouse.up();
    await says(page, `${second} is in both nests.`);
    expect(await sharedWith(1)).toEqual(ids);

    // From the open nest back to the shelf. The nests are high above, so the bar shows them.
    const inside = page.getByRole("list", { name: "In Aina's nest" }).getByRole("link").first();
    await pickUp(page, inside);
    await expect(page.locator("[data-nest-bar]")).toBeVisible();
    await carryTo(page, page.locator('[data-nest-bar] [data-place="waiting"]'));
    await page.mouse.up();
    await says(page, `${second} is out of both nests.`);
    expect(await sharedWith(1)).toEqual([]);
  });

  test("an egg that lies in a nest is taken by its middle, and moves to the other nest", async ({
    page,
  }) => {
    const { ids, games } = await newFamily(page);
    const { id = "", title = "" } = games[0] ?? {};
    await share(page, gameCalled(games, title), [ids[0] ?? ""]);
    await page.reload();
    const lying = (child = "") => page.locator(`[data-place="${child}"] .cursor-grab`);
    const carry = async (egg: Locator, to: string) => {
      // By its middle, where the front of the nest covers it.
      const { x, y } = await middleOf(egg);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 20, y - 10, { steps: 3 });
      await expect(page.getByTestId("flying-egg")).toBeVisible();
      await carryTo(page, page.locator(`[data-place="${to}"]`));
      await page.mouse.up();
      await expect(page.getByTestId("flying-egg")).toHaveCount(0);
    };
    const sharedWith = async () =>
      ((await (await page.request.get(`/api/games/${id}`)).json()) as Game).shared_with;

    await carry(lying(ids[0]), ids[1] ?? "");
    await expect(nest(page, "Danish")).toHaveAccessibleName(/1 game$/);
    expect(await sharedWith()).toEqual([ids[1]]);
    await expect(lying(ids[0])).toHaveCount(0);

    await carry(lying(ids[1]), "both");
    await says(page, `${title} is in both nests.`);
    expect((await sharedWith()).sort()).toEqual([...ids].sort());
  });

  test("Back from a game returns to the same spot on the page", async ({ page }) => {
    const { ids, games } = await newFamily(page);
    const { title = "" } = games[0] ?? {};
    await share(page, gameCalled(games, title), ids);
    await page.reload();
    const inside = page.getByRole("list", { name: "In Aina's nest" }).getByRole("link").first();
    await inside.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    expect(y).toBeGreaterThan(100);
    // The games come late, so at first the page is short.
    await page.route("**/api/games", async (route) => {
      await page.waitForTimeout(600);
      await route.continue();
    });
    await inside.click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.goBack();
    await expect(inside).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
  });

  test("a click still opens the game, and a small slip of the hand is a click", async ({
    page,
  }) => {
    await newFamily(page);
    const { x, y } = await middleOf(shelf(page).locator("[data-egg]").first());
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 3, y + 2);
    await page.mouse.up();
    await expect(page.getByRole("list", { name: "Questions and answers" })).toBeVisible();
  });
});

/** A real finger: the browser decides itself whether it scrolls. */
async function finger(page: Page) {
  const browser: CDPSession = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) =>
    browser.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
  let now = { x: 0, y: 0 };
  return {
    down: async (at: { x: number; y: number }) => {
      now = at;
      await send("touchStart", at);
    },
    moveTo: async (to: { x: number; y: number }, steps = 10) => {
      const from = now;
      for (let i = 1; i <= steps; i++) {
        now = {
          x: from.x + ((to.x - from.x) * i) / steps,
          y: from.y + ((to.y - from.y) * i) / steps,
        };
        await send("touchMove", now);
        await page.waitForTimeout(16);
      }
    },
    up: () => send("touchEnd"),
  };
}

const expectNothingSideways = async (page: Page) => {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
};

test.describe("with a finger", () => {
  test.skip(({ hasTouch }) => !hasTouch, "Only a phone has touch here.");

  test("held, an egg goes into a nest at the bottom of the screen", async ({ page }) => {
    const { ids, games } = await newFamily(page);
    const [game] = games;
    await shelf(page).scrollIntoViewIfNeeded();
    await waiting(page).evaluate((it) => {
      it.scrollIntoView();
    });
    const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
    const before = await scrolled();
    const hand = await finger(page);

    await hand.down(await middleOf(shelf(page).locator("[data-egg]").first()));
    await expect(page.getByTestId("flying-egg")).toBeVisible();
    const bar = page.locator("[data-nest-bar]");
    await expect(bar.getByRole("listitem")).toHaveText([
      "Aina's nest",
      "Both nests",
      "Danish's nest",
    ]);
    // It has come up, and it's all on the screen.
    await expect(bar).toBeInViewport({ ratio: 0.99 });
    await expectNothingSideways(page);
    await hand.moveTo(await middleOf(bar.locator(`[data-place="${ids[1] ?? ""}"]`)));
    await expect(bar.locator('[data-target="over"]')).toHaveText("Danish's nest");
    // The finger moved the egg, and not the page.
    expect(await scrolled()).toBe(before);
    await hand.up();
    await says(page, `${game?.title ?? ""} is in Danish's nest.`);
    await expect(page).toHaveURL(/\/parent/);
    await expect(bar).toHaveCount(0);
    await expect(nest(page, "Danish")).toHaveAccessibleName(/1 game$/);
    await expectNothingCutOff(page, [390]);
  });

  test("a finger that moves at once scrolls, and sideways it turns the page", async ({ page }) => {
    await newFamily(page);
    await waiting(page).evaluate((it) => {
      it.scrollIntoView({ block: "center" });
    });
    const before = await page.evaluate(() => window.scrollY);
    const first = await titles(page);
    const hand = await finger(page);
    const egg = await middleOf(shelf(page).locator("[data-egg]").first());
    await hand.down(egg);
    await hand.moveTo({ x: egg.x, y: egg.y - 160 });
    await hand.up();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 80);
    expect(await titles(page)).toBe(first);
    await expect(page.getByTestId("flying-egg")).toHaveCount(0);

    await waiting(page).evaluate((it) => {
      it.scrollIntoView();
    });
    const right = await middleOf(shelf(page).locator("[data-egg]").nth(1));
    await hand.down(right);
    await hand.moveTo({ x: right.x - 180, y: right.y + 6 });
    await hand.up();
    await expect.poll(() => titles(page)).not.toBe(first);
    await expect(range(page)).toHaveText("5 to 8 of 14");
    await hand.down(egg.y > 0 ? { ...right, x: 100 } : right);
    await hand.moveTo({ x: 300, y: right.y });
    await hand.up();
    await expect.poll(() => titles(page)).toBe(first);
    // It never opened a game.
    await expect(page).toHaveURL(/\/parent/);
  });
});

test("the button under an egg does the same with keys, and the years are asked about", async ({
  page,
}) => {
  const { games } = await newFamily(page, [AINA, DANISH]);
  const title = games[0]?.title ?? "";
  // After turning a page and coming back, the menu is still where it belongs.
  await press(page, "Older");
  await page.waitForTimeout(900);
  await press(page, "Newer");
  await page.waitForTimeout(900);
  const button = page.getByRole("button", { name: `Put in a nest: ${title}` }).first();
  await button.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: `Put ${title} in` });
  await expect(menu.getByRole("menuitem")).toHaveText([
    "Aina's nest",
    "Danish's nest",
    "Both nests",
  ]);
  await expect(menu).toBeInViewport({ ratio: 1 });
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  const question = page.getByRole("group", { name: "Put it in both nests?" });
  await expect(question).toContainText("Aina is in Year 3, and Danish is in Year 5.");
  await expect(question).toBeInViewport({ ratio: 1 });
  await question.getByRole("button", { name: "Put in both nests" }).click();
  await says(page, `${title} is in both nests.`);
  await expect(nest(page, "Danish")).toHaveAccessibleName(/1 game$/);

  const inside = page.getByRole("button", { name: `Move: ${title}` });
  await inside.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Take it out" }).click();
  await says(page, `${title} is out of both nests.`);
});

test("without movement, everything still works", async ({ page, hasTouch }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newFamily(page);
  const first = await titles(page);
  await press(page, "Older");
  await expect.poll(() => titles(page)).not.toBe(first);
  await pause(page);
  if (hasTouch) return;
  await pickUp(page, shelf(page).getByRole("link").first());
  await carryTo(page, page.locator('[data-place="both"]'));
  await page.mouse.up();
  await says(page, "is in both nests.");
});
