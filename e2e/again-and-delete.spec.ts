import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause, typeIn } from "./family";
import { gameCalled, giveSamples, share, type Game } from "./games";
import { expectNothingCutOff, setTextSize } from "./looks";
import { show } from "./topics";

/** Make a game again with another goal or level (MAKE-13), and delete one (SHARE-4). */

const title = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const prompt = (page: Page) => page.getByLabel("What should it be about?");
const sentence = (page: Page) => title(page, /^Make a .+ game for/);
const egg = (page: Page, { id }: Pick<Game, "id">) => page.locator(`a[href="/game#${id}"]`);
const isAsking = (page: Page, name: string) =>
  page.getByRole("heading", { name: `Delete “${name}”?` });

async function newFamily(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newParent(page);
  const [aina = "", danish = ""] = await addChildren(page, [AINA, DANISH]);
  return { aina, danish };
}

const gamesOf = async (page: Page) =>
  (await (await page.request.get("/api/games")).json()) as (Game & { level: string })[];

test("a game is made again with another level, and the old one stays", async ({ page }) => {
  await newFamily(page);
  await page.goto("/parent");
  await page.getByRole("link", { name: "Make a game" }).click();
  await expect(sentence(page)).toBeVisible();
  // On a phone the list's button comes where the link was, and a second tap there does nothing.
  await pause(page);
  await page.getByRole("button", { name: /^Pick what to practise/ }).click();
  await (await show(page)).getByRole("checkbox").first().check();
  await button(page, "Done").click();
  const goal = await page.getByRole("button", { name: /^Take off: / }).getAttribute("aria-label");
  await typeIn(prompt(page), "A long-neck who collects eggs");
  await button(page, "Make this game").click();
  await expect(title(page, /is ready!$/)).toBeVisible({ timeout: 60_000 });

  await pause(page);
  await button(page, "Make it again").click();
  await expect(sentence(page)).toBeFocused();
  await expect(prompt(page)).toHaveValue("A long-neck who collects eggs");
  await expect(button(page, goal ?? "")).toBeVisible();
  await expect(page.getByText(/you get a new game, and the old one stays/)).toBeVisible();
  await expectNothingCutOff(page);
  await setTextSize(page, 200);
  await expectNothingCutOff(page);
  await setTextSize(page, 100);

  await sentence(page).getByRole("button", { name: "Medium" }).click();
  await page.getByRole("group", { name: "Level" }).getByRole("button", { name: "Easy" }).click();
  await button(page, "Make this game").click();
  await expect(title(page, /is ready!$/)).toBeVisible({ timeout: 60_000 });
  expect((await gamesOf(page)).map(({ level }) => level).toSorted()).toEqual(["easy", "medium"]);
});

test("a sample game without a prompt fills in what it has, and Back leads to it", async ({
  page,
}) => {
  const { danish } = await newFamily(page);
  const nests = gameCalled(await giveSamples(page), "Rounding nests");
  // Danish has it, but it's for Year 3, and so is Aina.
  await share(page, nests, [danish]);
  await page.goto(`/game#${nests.id}`);
  await button(page, "Make it again").click();
  await expect(sentence(page)).toContainText("Aina");
  await expect(prompt(page)).toHaveValue("");
  await page.goBack();
  await expect(title(page, "Rounding nests")).toBeVisible();
});

test("a game goes only after a clear yes, and then it's gone everywhere", async ({ page }) => {
  const { aina } = await newFamily(page);
  const nests = gameCalled(await giveSamples(page), "Rounding nests");
  await share(page, nests, [aina]);
  await page.goto("/parent");
  await egg(page, nests).click();
  // A double tap only opens the question.
  await button(page, "Delete this game").dblclick();
  await expect(isAsking(page, "Rounding nests")).toBeVisible();
  await expect(page.getByText(/Aina has it now, and can't play it any more\./)).toBeVisible();
  await expect(page.getByText(/what was practised with it still counts\./)).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
  }
  await setTextSize(page, 100);
  await button(page, "Keep it").click();
  await expect(button(page, "Delete this game")).toBeFocused();
  expect(await gamesOf(page)).toHaveLength(10);

  await pause(page);
  await button(page, "Delete this game").click();
  await pause(page);
  await button(page, "Delete it").click();
  await expect(title(page, "What will they play next?")).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Rounding nests is deleted." }),
  ).toBeVisible();
  await expect(egg(page, nests)).toHaveCount(0);
  await expectNothingCutOff(page);
  expect(await gamesOf(page)).toHaveLength(9);
  await page.goForward();
  await expect(page.getByRole("button", { name: "Delete this game" })).toHaveCount(0);

  await page.goto("/parent");
  await button(page, "Children's area").click();
  await enterAs(page, AINA);
  await expect(page.getByText(/No games yet/)).toBeVisible();
});

test("a game that the other parent deleted is gone here too", async ({ page }) => {
  await newFamily(page);
  const nests = gameCalled(await giveSamples(page), "Rounding nests");
  await page.goto(`/game#${nests.id}`);
  await button(page, "Delete this game").click();
  expect((await page.request.delete(`/api/games/${nests.id}`)).status()).toBe(204);
  await pause(page);
  await button(page, "Delete it").click();
  await expect(title(page, "What will they play next?")).toBeVisible();
  await expect(egg(page, nests)).toHaveCount(0);
});
