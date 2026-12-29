import { expect, test, type Page, type Route } from "@playwright/test";
import { addChildren, AINA, DANISH, newParent, pause, typeIn } from "./family";
import { expectDarkWordsInTheSky, expectNothingCutOff, SCREENS, setTextSize } from "./looks";
import { listOf, show } from "./topics";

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

/** Where the message is. All of it has to be on the screen, above the bar and its curve. */
const placeOfMessage = (page: Page) =>
  page.evaluate(() => {
    const message = document.querySelector("[role=alert]")?.parentElement?.getBoundingClientRect();
    const ground = document.querySelector("[data-held] [data-edge]")?.getBoundingClientRect();
    if (!message || !ground) return "not there";
    const isInSight = message.top >= 0 && message.bottom <= ground.top;
    const [top, bottom, bar] = [message.top, message.bottom, ground.top].map(Math.round);
    return isInSight ? "in sight" : `${String(top)} to ${String(bottom)}, bar at ${String(bar)}`;
  });
const expectMessageInSight = (page: Page) =>
  expect.poll(() => placeOfMessage(page)).toBe("in sight");

/** The games this parent has, as the server knows them. */
const gamesOf = async (page: Page) =>
  (await (await page.request.get("/api/games")).json()) as { id: string }[];

test("a parent makes a game, sees what it practises, and puts it in the nest", async ({ page }) => {
  await openPage(page);
  await word(page, "Medium").click();
  await page.getByRole("group", { name: "Level" }).getByRole("button", { name: "Easy" }).click();
  await button(page, /^Pick what to practise from Year 3 Maths/).click();
  const goal = (await show(page)).getByRole("checkbox").first();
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

test("Suggest an idea gives another one each time, and makes nothing yet", async ({ page }) => {
  await openPage(page);
  await typeIn(prompt(page), "Eggs of my own");
  await button(page, "Suggest an idea").click();
  await expect(page.getByText("You can change anything in it.")).toBeVisible({ timeout: 20_000 });
  const first = await prompt(page).inputValue();
  await pause(page);
  await button(page, "Another idea").click();
  await expect(prompt(page)).not.toHaveValue(first, { timeout: 20_000 });
  const second = await prompt(page).inputValue();
  expect([first.length > 100, second.length > 100]).toEqual([true, true]);

  await button(page, "The one before").click();
  await expect(prompt(page)).toHaveValue(first);
  await pause(page);
  await button(page, "The newer one").click();
  await expect(prompt(page)).toHaveValue(second);
  await pause(page);
  await button(page, "Put my own words back").click();
  await expect(prompt(page)).toHaveValue("Eggs of my own");
  expect(await gamesOf(page)).toEqual([]);
});

test("while an idea is on its way the box shows an egg, and a late one changes nothing", async ({
  page,
}) => {
  await openPage(page);
  let arrive: () => void = () => undefined;
  const isLate = new Promise<void>((resolve) => (arrive = resolve));
  await page.route("**/api/prompts", async (route) => {
    await isLate;
    await route.fulfill({ json: { prompt: "Too late", goals: [] } }).catch(() => undefined);
  });
  await typeIn(prompt(page), "Eggs of my own");
  await button(page, "Suggest an idea").click();
  await expect(page.getByRole("status")).toContainText("Thinking of a game…");
  for (const percent of [200, 100]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
  }
  await word(page, "Medium").click();
  await page.getByRole("group", { name: "Level" }).getByRole("button", { name: "Easy" }).click();
  await expect(page.getByText("Thinking of a game…")).toBeHidden();
  arrive();
  await pause(page);
  await expect(prompt(page)).toHaveValue("Eggs of my own");
});

test("the box is as high as the longest idea, on every screen", async ({ page }) => {
  await openPage(page);
  const longest = "A baker packs trays of rolls, and Pip keeps losing count. "
    .repeat(11)
    .slice(0, 600);
  await page.route("**/api/prompts", (route) =>
    route.fulfill({ json: { prompt: `${longest.slice(0, 599)}.`, goals: [] } }),
  );
  await button(page, "Suggest an idea").click();
  await expect(page.getByText("0 letters left")).toBeVisible();
  for (const percent of [200, 100]) {
    await setTextSize(page, percent);
    for (const [width, height] of [...SCREENS, [2560, 1300]] as const) {
      await page.setViewportSize({ width, height });
      const hidden = () => prompt(page).evaluate((it) => it.scrollHeight - it.clientHeight);
      await expect.poll(hidden, `at ${String(width)} px, ${String(percent)}%`).toBeLessThan(1);
    }
    await expectNothingCutOff(page);
  }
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

test("what a parent writes for one child never turns up for the other", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPage(page);
  await typeIn(prompt(page), "Slow eggs");
  await button(page, "Make this game").click();
  await expect(making(page)).toBeVisible();
  await button(page, "Back to nests").click();
  await button(page, /^Danish/).click();
  await page.getByRole("link", { name: "Make a game for Danish" }).click();
  await expect(sentence(page)).toContainText("Danish");
  await expect(prompt(page)).toHaveValue("");
  await typeIn(prompt(page), "Sharks who share");

  // On the page itself too, and it says where the words are.
  const who = page.getByRole("group", { name: "Who it's for" });
  await word(page, "Danish").click();
  await expect(who).toContainText("What you wrote stays on Danish's page.");
  for (const percent of [200, 100]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
  }
  await who.getByRole("button", { name: /^Aina/ }).click();
  await expect(making(page).or(ready(page))).toBeVisible();
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  await button(page, "Make another game").click();
  await expect(sentence(page)).toContainText("Aina");
  await expect(prompt(page)).toHaveValue("");

  await word(page, "Aina").click();
  await who.getByRole("button", { name: /^Danish/ }).click();
  await expect(sentence(page)).toBeFocused();
  await expect(prompt(page)).toHaveValue("Sharks who share");
  await page.reload();
  await expect(prompt(page)).toHaveValue("Sharks who share");
});

test("two games on their way are both on the home page, and fit every screen", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await answerWith(page, { step: "writing" });
  await openPage(page);
  await typeIn(prompt(page), "Eggs for tea");
  await button(page, "Make this game").click();
  await expect(making(page)).toBeVisible();
  await button(page, "Back to nests").click();
  await button(page, /^Danish/).click();
  await page.getByRole("link", { name: "Make a game for Danish" }).click();
  await typeIn(prompt(page), "Sharks who share");
  await button(page, "Make this game").click();
  await expect(title(page, "Making a game for Danish")).toBeVisible();
  await button(page, "Back to nests").click();

  const eggs = page.getByRole("link", { name: /^Making/ });
  await expect(eggs).toHaveText(["Making Aina's game…", "Making Danish's game…"]);
  for (const percent of [200, 100]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, [360, 390, 768, 1024, 1440, 2560]);
  }
  await eggs.first().click();
  await expect(making(page)).toBeVisible();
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

for (const reducedMotion of ["no-preference", "reduce"] as const)
  test(`on a phone, why there's no game is all in sight, with motion: ${reducedMotion}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion });
    await openPage(page);
    await button(page, "Make this game").click();
    await expect(page.getByRole("alert")).toContainText("There's nothing to make yet.");
    await expectMessageInSight(page);

    await button(page, /^Pick what to practise/).click();
    await show(page);
    for (const i of [0, 1, 2]) await page.getByRole("checkbox").nth(i).check();
    await button(page, "Done").click();
    await typeIn(prompt(page), "Dragons");
    // The goals stand above the message, and on a slow line they come after it.
    await page.route(/\/api\/syllabus\/maths/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      await route.continue();
    });
    await page.route(BUILDS, async (route) => {
      const { id } = route.request().postDataJSON() as { id: string };
      const nothing = { game_id: null, problem: null, instead: null };
      await route.fulfill({ status: 201, json: { id, step: "reading", ...nothing } });
    });
    const misses: Partial<Build>[] = [
      {
        step: "refused",
        problem: "This isn't something children learn in Maths.",
        instead: "Practise this: adding prices in a shop.",
      },
      { step: "failed", problem: "It didn't work this time." },
    ];
    for (const miss of misses) {
      await page.unroute(ONE_BUILD);
      await answerWith(page, miss);
      await pause(page);
      await button(page, "Make this game").click();
      await expect(page.getByRole("alert")).toContainText(miss.problem ?? "");
      await expect(button(page, /^Take off/)).toHaveCount(3);
      await expectMessageInSight(page);
      await page.reload();
      await expect(page.getByRole("alert")).toContainText(miss.problem ?? "");
      await expect(button(page, /^Take off/)).toHaveCount(3);
      await expectMessageInSight(page);
    }

    await page.unroute(BUILDS);
    await page.route(BUILDS, (route) => route.abort());
    await pause(page);
    await button(page, "Make this game").click();
    await expect(page.getByRole("alert")).toContainText("We can't reach Learnosaur.");
    await expectMessageInSight(page);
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
    await (await show(page)).getByRole("checkbox").first().check();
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
  await show(page, (await listOf(page)).longest.name);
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

test("the golden egg shines only while someone points at it or reaches it with the keyboard", async ({
  page,
  isMobile,
  hasTouch,
}) => {
  await newParent(page);
  await addChildren(page, [AINA]);
  await page.reload();
  const egg = page.getByRole("link", { name: "Make a game" });
  const light = page.getByTestId("light");
  await expect(egg).toBeVisible();
  await expect(light).toHaveCSS("opacity", "0");
  if (!isMobile && !hasTouch) {
    await egg.hover();
    await expect(light).toHaveCSS("opacity", "1");
    await page.mouse.move(5, 5);
    await expect(light).toHaveCSS("opacity", "0");
  }
  await page.keyboard.press("Tab");
  while (!(await egg.evaluate((it) => it === document.activeElement)))
    await page.keyboard.press("Tab");
  await expect(light).toHaveCSS("opacity", "1");
});

for (const name of ["Sign out", "Forget this device"])
  test(`after ${name}, nothing a parent wrote stays in any tab`, async ({ page, context }) => {
    await newParent(page);
    const [id = ""] = await addChildren(page, [AINA]);
    const tabs = [page, await context.newPage()];
    for (const tab of tabs) {
      await tab.goto(`/make#${id}`);
      await prompt(tab).fill("Aina mixes up her 7 times table");
    }
    const kept = (tab: Page) =>
      tab.evaluate(() =>
        JSON.stringify([localStorage, sessionStorage].map((it) => Object.entries(it))),
      );
    for (const tab of tabs) expect(await kept(tab)).toContain("7 times table");
    await page.goto("/parent");
    await button(page, name).click();
    await expect(page).toHaveURL(/sign-in$/);
    for (const tab of tabs) {
      await expect.poll(() => kept(tab)).not.toMatch(/Aina|times table/);
      expect(await kept(tab)).not.toContain(id);
      await tab.reload();
      await expect(tab.getByText("Aina")).toHaveCount(0);
      expect(await kept(tab)).not.toMatch(/Aina|times table/);
    }
  });
