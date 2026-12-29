import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause, typeIn } from "./family";
import { eggOf, gameCalled, giveSamples, playThrough, share } from "./games";
import { expectNothingCutOff, setTextSize } from "./looks";
import { moreGames } from "./valley";

/** A parent tries a game and shares it, and a child plays it. Each game's own tests are elsewhere. */

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const says = (page: Page, text: string) =>
  expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();
const stars = (page: Page, count: number) =>
  expect(page.getByRole("img", { name: `${String(count)} of 3 stars` })).toBeVisible();

/** A family with two children and ten games. Nothing is shared yet. */
async function newFamily(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const parent = await newParent(page);
  const [aina = "", danish = ""] = await addChildren(page, [AINA, DANISH]);
  const games = await giveSamples(page);
  await page.goto("/parent");
  return { parent, aina, danish, games };
}

test("a parent plays first, then shares with both, and a child plays it", async ({ page }) => {
  test.setTimeout(90_000); // Every question, at the pace of a child
  const { games } = await newFamily(page);
  const nests = gameCalled(games, "Rounding nests");
  await expect(page.getByRole("heading", { name: "Waiting for a nest" })).toBeVisible();
  await expectNothingCutOff(page);

  await (await eggOf(page, "Rounding nests")).click();
  await expect(page.getByRole("list", { name: "Questions and answers" })).toBeVisible();
  await press(page, "Play it");
  await expectNothingCutOff(page);
  await playThrough(page, nests);
  await expect(page.getByText("This is your own try, so it isn't counted.")).toBeVisible();
  await expectNothingCutOff(page);
  await press(page, "Done");

  await press(page, "Put in both nests");
  await expect(page.getByText(/This is a Year 3 game\. Aina is in Year 3/)).toBeVisible();
  await expectNothingCutOff(page);
  await page
    .getByRole("group", { name: "Put it in both nests?" })
    .getByRole("button", { name: "Put in both nests" })
    .click();
  await says(page, "Rounding nests is in both nests.");
  await press(page, "Back to nests");
  await expect(page.getByRole("button", { name: /Aina.*Year 3, 1 game/ })).toBeVisible();

  await press(page, "Children's area");
  await enterAs(page, AINA);
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Rounding nests, Maths. New" }).click();
  await playThrough(page, nests, 2);
  await stars(page, 2);
  await expectNothingCutOff(page);
  await press(page, "Play again");
  await expect(page.getByRole("list", { name: "Nests" })).toBeVisible();
  await press(page, "Back");
  await expect(page.getByRole("button", { name: /Rounding nests.*2 of 3 stars/ })).toBeVisible();
  await expect(page.getByText("2 stars")).toBeVisible();
  await expectNothingCutOff(page);

  // Danish has the same game, with stars of his own.
  await press(page, "Change player");
  await enterAs(page, DANISH);
  await expect(page.getByRole("button", { name: "Rounding nests, Maths. New" })).toBeVisible();
});

test("a parent who missed what the other one did loses nothing", async ({ page, context }) => {
  const { aina, danish, games } = await newFamily(page);
  const { id } = gameCalled(games, "Rounding nests");
  const nestsWithIt = async () => {
    const reply = await page.request.get(`/api/games/${id}`);
    return ((await reply.json()) as { shared_with: string[] }).shared_with;
  };
  const other = await context.newPage();
  for (const parent of [page, other]) {
    await parent.goto(`/game#${id}`);
    await expect(parent.getByRole("button", { name: "Put in Aina's nest" })).toBeVisible();
  }
  await press(page, "Put in Aina's nest");
  await says(page, "Rounding nests is in Aina's nest.");

  // Pressed as this page still shows it. A tab that's looked at again would load the news first.
  await other
    .getByRole("button", { name: "Put in Danish's nest" })
    .evaluate((button: HTMLElement) => {
      button.click();
    });
  const warning = other.getByRole("group", { name: "Put it in both nests?" });
  await expect(warning).toBeVisible();
  expect(await nestsWithIt()).toEqual([aina]);
  await warning.getByRole("button", { name: "Put in both nests" }).click();
  await says(other, "Rounding nests is in Danish's nest.");
  expect(await nestsWithIt()).toEqual([aina, danish]);
});

test("nests full of games fit, also with large text", async ({ page }) => {
  const { aina, danish, games } = await newFamily(page);
  const fits = async () => {
    for (const percent of [100, 200]) {
      await setTextSize(page, percent);
      await expectNothingCutOff(page);
    }
    await setTextSize(page, 100);
  };
  await fits();
  for (const game of games) await share(page, game, [aina, danish]);
  await page.reload();
  await expect(page.getByRole("button", { name: /Aina.*10 games/ })).toBeVisible();
  await fits();
  await (await eggOf(page, "Rounding nests")).click();
  await expect(page.getByRole("list", { name: "Questions and answers" })).toBeVisible();
  await fits();
  // It's where the egg was a moment ago.
  await pause(page);
  await press(page, "Take out of Aina's nest");
  await expect(page.getByRole("group", { name: "Take it out of Aina's nest?" })).toBeVisible();
  await fits();
  await press(page, "Cancel");
  await press(page, "Back to nests");
  await press(page, "Children's area");
  await enterAs(page, AINA);
  // One is the next game. The others stand along the path, a few at a time.
  const eggs = page.getByRole("button", { name: /Maths\. New/ }).locator("[data-egg]");
  await expect(eggs.first()).toBeVisible();
  const seen = new Set<string | null>();
  for (;;) {
    for (const egg of await eggs.all()) seen.add(await egg.getAttribute("data-egg"));
    await fits();
    if ((await moreGames(page).count()) === 0) break;
    await moreGames(page).click();
  }
  expect(seen.size).toBe(10);
});

test("the egg and the nests stand in the middle, also with large text", async ({ page }) => {
  await newFamily(page);
  const middle = async (role: "link" | "button", name: string | RegExp) => {
    const box = await page.getByRole(role, { name }).first().boundingBox();
    if (!box) throw new Error(`${String(name)} isn't on the page`);
    return box.x + box.width / 2;
  };
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    for (const width of [390, 768, 1024, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      const half = await page.evaluate(() => document.documentElement.clientWidth / 2);
      const where = `${String(width)} px, text at ${String(percent)}%`;
      const [egg, left, right] = [
        await middle("link", "Make a game"),
        await middle("button", /^Aina/),
        await middle("button", /^Danish/),
      ];
      expect(Math.abs(egg - half), `the egg, ${where}`).toBeLessThan(2);
      expect(Math.abs((left + right) / 2 - half), `the nests, ${where}`).toBeLessThan(2);
    }
  }
});

test("a game taken out while a child plays can be finished once", async ({ page, browser }) => {
  test.setTimeout(90_000); // Every question, at the pace of a child
  const { parent, aina, games } = await newFamily(page);
  const nests = gameCalled(games, "Rounding nests");
  await share(page, nests, [aina]);

  const tablet = await browser.newContext({ reducedMotion: "reduce" });
  const child = await tablet.newPage();
  await child.goto("/sign-in");
  await typeIn(child.getByLabel("Your email"), parent.email);
  await typeIn(child.getByLabel("Your password"), parent.password);
  await press(child, "Sign in");
  await press(child, "Children's area");
  await enterAs(child, AINA);
  await child.getByRole("button", { name: /Rounding nests/ }).click();
  await expect(child.getByRole("button", { name: "Play", exact: true })).toBeVisible();

  await page.reload();
  await (await eggOf(page, "Rounding nests")).click();
  await press(page, "Take out of Aina's nest");
  await press(page, "Take out");
  await says(page, "Rounding nests is out of Aina's nest.");

  await playThrough(child, nests);
  await stars(child, 3);
  await press(child, "Play again");
  await says(child, "Rounding nests isn't in your nest any more.");
  await expect(child.getByRole("button", { name: /Rounding nests/ })).toHaveCount(0);
  await expectNothingCutOff(child);
  await tablet.close();
});

test("a child can't reach a game that isn't shared with them", async ({ page }) => {
  const { danish, games } = await newFamily(page);
  const nests = gameCalled(games, "Rounding nests");
  await share(page, nests, [danish]);
  await page.reload();
  await press(page, "Children's area");
  await enterAs(page, AINA);
  await expect(page.getByText(/No games yet/)).toBeVisible();
  await page.goto(`/play/game#${nests.id}`);
  await says(page, "That game isn't in your nest.");
  for (const address of [`/game#${nests.id}`, `/game/play#${nests.id}`]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByText("Rounding nests")).toHaveCount(0);
  }
  expect((await page.request.get("/api/games")).status()).toBe(403);
  expect((await page.request.get(`/api/voice/${nests.id}?text=32`)).status()).toBe(404);
});
