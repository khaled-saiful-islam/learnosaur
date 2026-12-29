import { expect, test, type Page } from "@playwright/test";
import { pause } from "./family";
import { expectDarkWordsInTheSky, expectNothingCutOff, SCREENS, setTextSize } from "./looks";
import { moreGames, nextGame, onThePath, openValley } from "./valley";

/** A child's own valley: one picture that fills the screen, however many games are in it (CHILD-3). */

const COUNTS = [0, 1, 2, 7, 20];
const WIDTHS = [390, 768, 1024, 1440, 2560];
/** Everything has to be on the first screen of these. */
const WHOLE = [
  [1440, 900],
  [1024, 768],
  [2560, 1320],
] as const;
/** Small phones, and phones whose browser takes a part of the screen */
const SHORT = [
  [390, 664],
  [390, 600],
  [375, 553],
  [412, 660],
  [360, 640],
  [320, 568],
] as const;
const LONGEST = ["Muhammad Danish Hakimi bin Azl", "W".repeat(30)];

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

/** How far the page is higher than the screen */
const below = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

for (const games of COUNTS)
  test(`with ${String(games)} games the first screen is whole, and nothing is cut off`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openValley(page, { games });
    for (const [width, height] of WHOLE) {
      await page.setViewportSize({ width, height });
      await expect
        .soft(
          async () => {
            expect(await below(page)).toBeLessThanOrEqual(0);
          },
          `${String(width)} x ${String(height)}`,
        )
        .toPass({ timeout: 2_000 });
    }
    // On a phone the path comes right below the next game.
    await page.setViewportSize({ width: 390, height: 844 });
    const what =
      games === 0 ? page.getByText(/^No games yet/) : page.getByText("Play", { exact: true });
    await expect(what).toBeInViewport({ ratio: 1 });
    for (const percent of [100, 200]) {
      await setTextSize(page, percent);
      await expectNothingCutOff(page, WIDTHS);
    }
  });

for (const games of [1, 7])
  test(`Play is on the first screen of every short phone, with ${String(games)} in the nest`, async ({
    page,
  }) => {
    const title = "The great dinosaur egg hunt"; // Two lines on most of them
    for (const nickname of ["Mia", "Christopher"])
      for (const stars of [[null], [2, 3]]) {
        await openValley(page, { games, nickname, stars, title });
        for (const [width, height] of SHORT) {
          await page.setViewportSize({ width, height });
          const where = `${nickname}, ${stars[0] ? "stars" : "new"}, ${String(width)} x ${String(height)}`;
          const play = page.getByText("Play", { exact: true });
          await expect.soft(play, where).toBeInViewport({ ratio: 1 });
          // The next egg looks in from below, so a child knows that there's more.
          if (games > 1 && nickname === "Mia" && width >= 360)
            await expect.soft(onThePath(page).first(), where).toBeInViewport({ ratio: 0.1 });
        }
      }
  });

test("the longest names fit, and every dark word stays in the sky", async ({ page }) => {
  test.setTimeout(120_000);
  for (const nickname of ["Aina", ...LONGEST]) {
    await openValley(page, { nickname, avatar: "bronto", games: 7 });
    await expectNothingCutOff(page, WIDTHS);
    await expectDarkWordsInTheSky(page, [...SCREENS, [1920, 1080], [2560, 1320]]);
  }
});

test("the dinosaur, the nest and the sign stand on the hill at every size", async ({ page }) => {
  for (const games of [0, 1, 7]) {
    await openValley(page, { games });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const floating = await page.evaluate(() => {
        const isOnHill = (selector: string) => {
          const part = document.querySelector(selector);
          part?.scrollIntoView({ block: "center" });
          const { left, width: wide, bottom } = part?.getBoundingClientRect() ?? new DOMRect();
          return document
            .elementsFromPoint(left + wide / 2, bottom - 3)
            .some((it) => it.getAttribute("fill") === "var(--color-hill)");
        };
        return ["[data-testid=dinosaur]", ".valley-nest", ".valley-posts"].filter(
          (part) => !isOnHill(part),
        );
      });
      expect(floating, `${String(games)} games, ${String(width)} px`).toEqual([]);
    }
  }
});

test("the arrow leads past every game, and stays where it is", async ({ page }) => {
  const games = await openValley(page, { games: 20 });
  const seen = [await nextGame(page).locator("[data-egg]").getAttribute("data-egg")];
  const arrow = moreGames(page);
  const place = await arrow.boundingBox();
  for (;;) {
    for (const egg of await onThePath(page).locator("[data-egg]").all())
      seen.push(await egg.getAttribute("data-egg"));
    if ((await arrow.count()) === 0) break;
    const now = await arrow.boundingBox();
    expect(now?.x).toBeCloseTo(place?.x ?? 0, 0);
    await arrow.click();
    await pause(page);
  }
  expect(seen.toSorted()).toEqual(games.map(({ id }) => id).toSorted());
  await expect(page.getByRole("button", { name: "Games before these" })).toBeVisible();
});

test("everything to tap is large enough for small hands", async ({ page }) => {
  await openValley(page, { games: 20 });
  await moreGames(page).click();
  for (const thing of await page.getByRole("button").or(page.getByRole("link")).all()) {
    const box = await thing.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0), await thing.ariaSnapshot()).toBeGreaterThan(
      63,
    );
  }
});

test("nothing moves for someone who asked for less movement", async ({ page }) => {
  await openValley(page, { games: 7 });
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("the keyboard reaches the next game first, then the path", async ({ page }) => {
  await openValley(page, { games: 3 });
  const names = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab");
    names.push(
      await page.evaluate(
        () => document.activeElement?.ariaLabel ?? document.activeElement?.textContent,
      ),
    );
  }
  expect(names).toEqual([
    "Times table twins, Maths. New",
    "Little nest, big nest, English. 2 of 3 stars",
    "Rounding nests, Science. 3 of 3 stars",
  ]);
});
