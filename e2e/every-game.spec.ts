import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause } from "./family";
import { giveSamples, playThrough, share, type Game } from "./games";
import { expectNothingCutOff } from "./looks";

/** An evening with Learnosaur: a parent tries every kind of game, and then their children play them. */

const LITTLE_ONE = { ...DANISH, nickname: "Danish", year: 1 };
const TYPES = ["sort", "match", "order", "spot", "quick"] as const;

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const egg = (page: Page, { title }: Game, state: string | RegExp) =>
  page.getByRole("button", { name: title }).and(page.getByRole("button", { name: state }));
const inYear = (games: Game[], year: number) =>
  TYPES.map((type) => {
    const game = games.find((it) => it.year === year && it.content.type === type);
    if (!game) throw new Error(`There's no ${type} game for Year ${String(year)}`);
    return game;
  });

async function newFamily(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newParent(page);
  const ids = await addChildren(page, [AINA, LITTLE_ONE]);
  return { ids, games: await giveSamples(page) };
}

test("a parent can try every kind of game, and none of it counts", async ({ page }) => {
  test.setTimeout(180_000);
  const { ids, games } = await newFamily(page);
  for (const game of inYear(games, 3)) {
    await page.goto(`/game#${game.id}`);
    await press(page, "Play it");
    await playThrough(page, game, 1);
    await expect(page.getByText("This is your own try, so it isn't counted.")).toBeVisible();
    await share(page, game, ids.slice(0, 1));
  }
  await page.goto("/parent");
  await press(page, "Children's area");
  await enterAs(page, AINA);
  for (const game of inYear(games, 3)) await expect(egg(page, game, /New$/)).toBeVisible();
  await expect(page.getByText(/^\d+ stars?$/)).toHaveCount(0);
});

for (const [child, year] of [
  [AINA, 3],
  [LITTLE_ONE, 1],
] as const)
  test(`a child in Year ${String(year)} plays every kind of game`, async ({ page }) => {
    test.setTimeout(240_000);
    const { ids, games } = await newFamily(page);
    const mine = inYear(games, year);
    for (const game of games)
      await share(page, game, game.year === 3 ? [ids[0] ?? ""] : [ids[1] ?? ""]);
    await page.goto("/parent");
    await press(page, "Children's area");
    await enterAs(page, child);
    for (const game of mine) {
      await egg(page, game, /New$/).click();
      await playThrough(page, game);
      await expect(page.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
      await expectNothingCutOff(page);
      await press(page, "Back");
      await expect(egg(page, game, /3 of 3 stars/)).toBeVisible();
      await pause(page);
    }
    await expect(page.getByText(`${String(mine.length * 3)} stars`)).toBeVisible();

    // A worse day later changes nothing.
    const again = mine[0] as Game;
    await egg(page, again, /3 of 3 stars/).click();
    await playThrough(page, again, 2);
    await expect(page.getByRole("img", { name: "2 of 3 stars" })).toBeVisible();
    await press(page, "Back");
    await expect(egg(page, again, /3 of 3 stars/)).toBeVisible();
    await expect(page.getByText(`${String(mine.length * 3)} stars`)).toBeVisible();
  });
