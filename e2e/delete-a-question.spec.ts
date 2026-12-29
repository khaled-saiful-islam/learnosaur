import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause, typeIn } from "./family";
import { gameCalled, giveSamples, howManyAsked, playThrough, share, type Game } from "./games";
import { expectNothingCutOff, setTextSize } from "./looks";

/** A parent deletes questions of a game, also while a child is playing with it (SHARE-4). */

const WIDTHS = [320, 390, 768, 1024, 1440, 2560];
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const list = (page: Page) => page.getByRole("list", { name: "Questions and answers" });
const lines = (page: Page) => list(page).getByRole("listitem");
const asking = (page: Page) => page.getByRole("group", { name: /^Delete this question\?/ });

async function newFamily(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const parent = await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA, DANISH]);
  return { parent, aina, games: await giveSamples(page) };
}

const now = async (page: Page, { id }: Game) =>
  (await (await page.request.get(`/api/games/${id}`)).json()) as Game;
const idsOf = ({ content }: Game) =>
  (content.type === "match" ? content.pairs : content.items).map(({ id }) => id);

test("a question goes after a clear yes, and stays away", async ({ page }) => {
  test.setTimeout(120_000);
  const { games } = await newFamily(page);
  const sprint = gameCalled(games, "Meadow sprint");
  const ids = idsOf(sprint);
  await page.goto(`/game#${sprint.id}`);
  await expect(lines(page)).toHaveCount(ids.length);

  // A double tap only opens the question, also where "Delete it" could be.
  await lines(page)
    .nth(1)
    .getByRole("button", { name: /^Delete/ })
    .dblclick();
  await expect(asking(page)).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, WIDTHS);
  }
  await setTextSize(page, 100);
  await press(page, "Keep it");
  await expect(
    lines(page)
      .nth(1)
      .getByRole("button", { name: /^Delete/ }),
  ).toBeFocused();
  expect(idsOf(await now(page, sprint))).toEqual(ids);

  await pause(page);
  await lines(page)
    .nth(1)
    .getByRole("button", { name: /^Delete/ })
    .click();
  await pause(page);
  await press(page, "Delete it");
  const left = `Deleted. ${String(ids.length - 1)} questions left.`;
  await expect(lines(page).nth(1).getByRole("status")).toHaveText(left);
  await expect(lines(page).nth(1)).toBeInViewport({ ratio: 1 });
  await expect(lines(page)).toHaveCount(ids.length - 1);
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, WIDTHS);
  }
  await setTextSize(page, 100);
  await page.reload();
  await expect(lines(page)).toHaveCount(ids.length - 1);
  await expect(page.getByText(left)).toHaveCount(0);
  expect(idsOf(await now(page, sprint))).toEqual(ids.filter((id) => id !== ids[1]));
});

test("from its own page it leads back to the game, and what was typed is gone", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { games } = await newFamily(page);
  const nests = gameCalled(games, "Rounding nests");
  const ids = idsOf(nests);
  await page.goto(`/game#${nests.id}`);
  await lines(page)
    .first()
    .getByRole("link", { name: /^Change it/ })
    .click();
  await typeIn(page.getByLabel("On the egg", { exact: true }), "38");
  await press(page, "Delete this question");
  await expect(asking(page)).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, WIDTHS);
  }
  await setTextSize(page, 100);
  await pause(page);
  await press(page, "Delete it");
  await expect(lines(page).first().getByRole("status")).toHaveText(
    `Deleted. ${String(ids.length - 1)} questions left.`,
  );
  await expect(page.getByText("It isn't saved yet.")).toHaveCount(0);
  // Back doesn't lead to a page about nothing.
  await page.goBack();
  await expect(page.getByText("We can't find that question.")).toHaveCount(0);
});

test("a pair that three others need stays, and the parent reads why", async ({ page }) => {
  test.setTimeout(120_000);
  const { games } = await newFamily(page);
  const twins = gameCalled(games, "Times table twins");
  await page.goto(`/game#${twins.id}`);
  // Delete until the game can't do without the next one.
  for (;;) {
    await lines(page)
      .first()
      .getByRole("button", { name: /^Delete/ })
      .click();
    await pause(page);
    const reply = page.waitForResponse((it) => it.request().method() === "DELETE");
    await press(page, "Delete it");
    if ((await reply).status() === 409) break;
    await expect(page.getByText(/^Deleted\. \d+ questions left\.$/)).toHaveCount(1);
    await pause(page);
  }
  await expect(lines(page).first().getByRole("alert")).toBeVisible();
  await expect(
    lines(page)
      .first()
      .getByRole("link", { name: /^Change it/ }),
  ).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, WIDTHS);
  }
  expect(idsOf(await now(page, twins)).length).toBeGreaterThanOrEqual(6);
});

test("a child who's playing keeps all their stars, and the next round doesn't have it", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000); // Every question, at the pace of a child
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
  const round = child.waitForResponse((it) => /\/rounds$/.test(new URL(it.url()).pathname));
  await child.getByRole("button", { name: /Rounding nests/ }).click();
  const asked = idsOf((await (await round).json()) as Game);
  expect(asked).toHaveLength(12);
  await expect(child.getByRole("button", { name: "Play", exact: true })).toBeVisible();

  // Three that this child is going to see
  for (const id of asked.slice(0, 3)) {
    const reply = await page.request.delete(`/api/games/${nests.id}/items/${id}`);
    expect(reply.status()).toBe(200);
  }
  await playThrough(child, nests);
  await expect(child.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();

  await child.reload();
  await expect(child.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  // It throws if there's a question that isn't in the game any more.
  await playThrough(child, await now(page, nests));
  await expect(child.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
  await tablet.close();
});

test("an older game asks twelve, and other ones the next time", async ({ page }) => {
  test.setTimeout(90_000);
  const { games } = await newFamily(page);
  const sprint = gameCalled(games, "Meadow sprint");
  const rounds: string[][] = [];
  page.on("response", (it) => {
    if (it.url().endsWith("/round")) void it.json().then((game: Game) => rounds.push(idsOf(game)));
  });
  await page.goto(`/game#${sprint.id}`);
  await expect(page.getByText(/they get 12 of these \d+ questions\.$/)).toBeVisible();
  await press(page, "Play it");
  await playThrough(page, sprint);
  await press(page, "Play again");
  await expect(page.getByRole("img", { name: "0 of 12 done" })).toBeVisible();
  expect(await howManyAsked(page)).toBe(12);
  const [played, next] = rounds.slice(-2);
  expect(next).toHaveLength(12);
  expect(next?.toSorted()).not.toEqual(played?.toSorted());
});
