import { expect, test, type Page, type Route } from "@playwright/test";
import { addChildren, AINA, DANISH, newParent, pause, typeIn } from "./family";
import { expectDarkWordsInTheSky, expectNothingCutOff, SCREENS, setTextSize } from "./looks";

/**
 * As agreed in docs/plans/phase-4-make-games-with-ai.md. The server makes these games with its
 * stand-in for the AI. What it can't be asked to do, such as refuse, is answered here.
 */
type Build = {
  id: string;
  step: "reading" | "writing" | "checking" | "ready" | "refused" | "failed";
  game_id: string | null;
  problem: string | null;
  instead: string | null;
};

const BUILDS = "**/api/builds";
const ONE_BUILD = /\/api\/builds\/(?!left$)[^/]+$/;
const LEFT = "**/api/builds/left";

const title = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const sentence = (page: Page) => title(page, /^Make a .+ game for/);
const prompt = (page: Page) => page.getByLabel("What should it be about?");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const word = (page: Page, name: string) => sentence(page).getByRole("button", { name });
const making = (page: Page) => title(page, "Making a game for Aina");
const ready = (page: Page) => title(page, /is ready!$/);

/** A parent with Aina in Year 3 and Danish in Year 5, about to make a game for Aina. */
async function openPage(page: Page) {
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA, DANISH]);
  await page.goto("/parent");
  await page.getByRole("link", { name: "Make a game" }).click();
  await expect(sentence(page)).toBeFocused();
  return `/make#${aina}`;
}

/** Every look at a build gets this answer, whatever the server is doing. */
const answerWith = (page: Page, answer: Partial<Build>) =>
  page.route(ONE_BUILD, async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").at(-1);
    const nothing = { game_id: null, problem: null, instead: null };
    await route.fulfill({ json: { id, ...nothing, ...answer } });
  });

/** The games this parent has, as the server knows them. */
const gamesOf = async (page: Page) =>
  (await (await page.request.get("/api/games")).json()) as { id: string }[];

test("a parent makes a game, sees what it practises, and puts it in the nest", async ({ page }) => {
  await openPage(page);
  await word(page, "Medium").click();
  await page.getByRole("group", { name: "Level" }).getByRole("button", { name: "Easy" }).click();
  await button(page, /^Pick what to practise from Year 3 Maths/).click();
  const goal = page.getByRole("checkbox").first();
  await goal.check();
  await expect(page.getByText("1 of 3 picked")).toBeVisible();
  await button(page, "Done").click();
  await typeIn(prompt(page), "A long-neck who collects eggs");

  const asked = page.waitForRequest((it) => it.method() === "POST" && it.url().endsWith("/builds"));
  await button(page, "Make this game").click();
  const body = (await asked).postDataJSON() as Record<string, unknown>;
  expect(Object.keys(body).toSorted()).toEqual(
    ["goals", "id", "level", "prompt", "subject", "type", "year"], // Never whose it is (SAFE-4)
  );
  expect(JSON.stringify(body)).not.toContain(AINA.nickname);

  await expect(ready(page)).toBeFocused({ timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "What it practises" })).toBeVisible();
  expect(await gamesOf(page)).toHaveLength(1);
  await button(page, "Put in Aina's nest").click();
  await expect(page.getByRole("status").filter({ hasText: "Aina" })).toBeVisible();
  await button(page, "Back to nests").click();
  await expect(page.getByRole("link", { name: "Make a game" })).toBeVisible();
});

test("Suggest a prompt gives words to change, and makes nothing yet", async ({ page }) => {
  await openPage(page);
  await button(page, "Suggest a prompt").click();
  await expect(prompt(page)).not.toBeEmpty({ timeout: 60_000 });
  await expect(page.getByText("You can change anything in it.")).toBeVisible();
  expect(await gamesOf(page)).toEqual([]);
});

test("pressing twice, loading the page again and going Back make one game", async ({ page }) => {
  await openPage(page);
  await typeIn(prompt(page), "Rounding, with eggs");
  await button(page, "Make this game").dblclick();
  await expect(making(page).or(ready(page))).toBeVisible();
  await page.reload();
  await expect(making(page).or(ready(page))).toBeVisible();
  await page.goBack();
  await expect(title(page, "What will they play next?")).toBeVisible();
  await page.goForward();
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  expect(await gamesOf(page)).toHaveLength(1);
});

test("a parent who leaves finds the new game on the home page", async ({ page }) => {
  await openPage(page);
  await typeIn(prompt(page), "Rounding, with eggs");
  await button(page, "Make this game").click();
  await expect(making(page).or(ready(page))).toBeVisible();
  await button(page, "Back to nests").click();
  const isThere = async () => (await gamesOf(page)).length;
  await expect.poll(isThere, { timeout: 60_000 }).toBe(1);
  await page.reload();
  const [game] = await gamesOf(page);
  await expect(page.locator(`a[href="/game#${game?.id ?? ""}"]`)).toBeVisible();
});

test("a reply that gets lost doesn't make a second game, in this tab or a copy", async ({
  page,
}) => {
  await openPage(page);
  let lost = 0;
  await page.route(BUILDS, async (route: Route) => {
    if (lost > 0) return route.continue();
    lost += 1;
    await route.fetch(); // The server has it, and the answer never arrives.
    await route.abort();
  });
  await typeIn(prompt(page), "Rounding, with eggs");
  await button(page, "Make this game").click();
  await expect(page.getByRole("alert")).toContainText("We can't reach Learnosaur.");
  await expect(prompt(page)).toHaveValue("Rounding, with eggs");
  await typeIn(prompt(page), "Rounding, with eggs and nests");
  await pause(page);
  await button(page, "Make this game").click();
  await expect(making(page).or(ready(page))).toBeVisible();
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  expect(await gamesOf(page)).toHaveLength(1);
});

test("while one game is being made, another child gets one of their own", async ({ page }) => {
  test.setTimeout(90_000); // Each step of a slow one takes 3 seconds.
  await openPage(page);
  await typeIn(prompt(page), "Slow eggs");
  await button(page, "Make this game").click();
  await expect(making(page)).toBeVisible();
  await button(page, "Back to nests").click();
  await expect(page.getByRole("link", { name: "Making your game…" })).toBeVisible();

  const family = (await (await page.request.get("/api/children")).json()) as {
    id: string;
    nickname: string;
  }[];
  const danish = family.find(({ nickname }) => nickname === DANISH.nickname);
  await page.goto(`/make#${danish?.id ?? ""}`);
  await expect(sentence(page)).toContainText("Danish");
  await typeIn(prompt(page), "Slow sharks");
  await button(page, "Make this game").click();
  await expect(title(page, "Making a game for Danish")).toBeVisible();
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  const years = async () =>
    ((await (await page.request.get("/api/games")).json()) as { year: number }[])
      .map(({ year }) => year)
      .toSorted();
  await expect.poll(years, { timeout: 60_000 }).toEqual([AINA.year, DANISH.year]);
});

test("a refusal, a failure and no games left each say so, and the words stay", async ({ page }) => {
  await openPage(page);
  await page.route(BUILDS, async (route) => {
    const { id } = route.request().postDataJSON() as { id: string };
    const nothing = { game_id: null, problem: null, instead: null };
    await route.fulfill({ status: 201, json: { id, step: "reading", ...nothing } });
  });
  const told = page.getByRole("alert");
  await answerWith(page, {
    step: "refused",
    problem: "This isn't something children learn in Maths.",
    instead: "Practise this: adding prices in a shop.",
  });
  await typeIn(prompt(page), "Dragons");
  await button(page, "Make this game").click();
  await expect(told).toContainText("This isn't something children learn in Maths.");
  await expect(prompt(page)).toHaveValue("Dragons");
  await expectNothingCutOff(page);
  await button(page, "Use these words").click();
  await expect(prompt(page)).toHaveValue("Practise this: adding prices in a shop.");

  await page.unroute(ONE_BUILD);
  await answerWith(page, { step: "failed", problem: "It didn't work this time." });
  await pause(page);
  await button(page, "Make this game").click();
  await expect(told).toContainText("It didn't work this time.");
  await expect(prompt(page)).toHaveValue("Practise this: adding prices in a shop.");

  await page.unroute(BUILDS);
  await page.route(BUILDS, (route) =>
    route.fulfill({
      status: 429,
      headers: { "Retry-After": "7200" },
      json: { detail: "You've made 10 games in the last 24 hours." },
    }),
  );
  await pause(page);
  await button(page, "Make this game").click();
  await expect(page.getByText(/You can make the next one (today|tomorrow) at/)).toBeVisible();
  await expect(prompt(page)).toHaveValue("Practise this: adding prices in a shop.");
  await expectNothingCutOff(page);
});

for (const percent of [100, 200])
  test(`nothing is cut off on the way to a game, with text at ${String(percent)}%`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const address = await openPage(page);
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
    await word(page, "whatever fits best").click();
    await expectNothingCutOff(page);
    await page.keyboard.press("Escape");
    await button(page, /^Pick what to practise/).click();
    await page.getByRole("checkbox").first().check();
    await expectNothingCutOff(page);
    await button(page, "Done").click();
    await expectNothingCutOff(page);
    for (const step of ["reading", "writing", "checking"] as const) {
      await page.unroute(ONE_BUILD);
      await answerWith(page, { step });
      await page.goto("/parent");
      await page.goto(`${address}/11111111-1111-4111-8111-111111111111`);
      await expect(making(page)).toBeVisible();
      await setTextSize(page, percent);
      await expectNothingCutOff(page);
    }
  });

test("with only a child's name in it, the box says what to write instead", async ({ page }) => {
  await openPage(page);
  await typeIn(prompt(page), AINA.nickname);
  await button(page, "Make this game").click();
  await expect(page.getByRole("alert")).toContainText("We always take your child's name out");
  await expect(prompt(page)).toBeFocused();
  await expect(prompt(page)).toHaveAccessibleDescription(/nothing was left/);
  await expectNothingCutOff(page);
  await prompt(page).press("End");
  await prompt(page).pressSequentially(" counts eggs in tens");
  await expect(page.getByRole("alert")).toBeHidden();
  await button(page, "Make this game").click();
  await expect(ready(page)).toBeFocused({ timeout: 60_000 });
});

test("the words over the dinosaur stay in the sky, also on a very wide screen", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const address = await openPage(page);
  // The longest words of the three steps
  await answerWith(page, { step: "checking" });
  await page.goto(`${address}/11111111-1111-4111-8111-111111111111`);
  await expect(making(page)).toBeVisible();
  await expectDarkWordsInTheSky(page, [...SCREENS, [1920, 1080], [2560, 1267]]);
});

test("the long-neck's tail never touches the words beside it", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newParent(page);
  const [child = ""] = await addChildren(page, [{ ...AINA, nickname: "Maximiliana-Sophia" }]);
  await answerWith(page, { step: "writing" });
  await page.goto("/parent");
  await page.goto(`/make#${child}/11111111-1111-4111-8111-111111111111`);
  await expect(title(page, /^Making a game for/)).toBeVisible();
  // The longest words come when the connection goes.
  await page.unroute(ONE_BUILD);
  await page.route(ONE_BUILD, (route) => route.abort());
  await expect(page.getByText(/^We can't reach Learnosaur right now/)).toBeVisible({
    timeout: 20_000,
  });
  for (const percent of [100, 125, 175, 200]) {
    await setTextSize(page, percent);
    // Also where the two only just fit side by side
    await expectNothingCutOff(page, [1024, 1088, 1280, 1344, 1440, 1792, 2560]);
  }
});

test("the keyboard is enough, and the bar never hides where it is", async ({ page }) => {
  await page.route(LEFT, (route) => route.fulfill({ json: { left: 7, next_at: null } }));
  await openPage(page);
  await word(page, "Medium").press("Enter");
  const level = page.getByRole("group", { name: "Level" });
  await expect(level.getByRole("button", { name: "Medium" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(word(page, "Advanced")).toBeFocused();

  await button(page, /^Pick what to practise/).press("Enter");
  await expect(title(page, "What should it practise?")).toBeFocused();
  const boxes = page.getByRole("checkbox");
  await expect(boxes.first()).toBeVisible();
  await boxes.first().focus();
  const count = Math.min(await boxes.count(), 25);
  for (let i = 0; i < count; i++) {
    const hidden = await page.evaluate(() => {
      const line = document.activeElement?.closest("li")?.getBoundingClientRect();
      const bar = document.querySelector("[data-held]")?.getBoundingClientRect();
      return !line || !bar || line.bottom > bar.top + 1;
    });
    expect(hidden, `goal ${String(i + 1)}`).toBe(false);
    await page.keyboard.press("Tab");
  }
});
