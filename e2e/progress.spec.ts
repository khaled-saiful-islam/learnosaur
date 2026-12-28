import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, typeIn } from "./family";
import { playThrough, type Game } from "./games";
import { expectDarkWordsInTheSky, expectNothingCutOff, setTextSize } from "./looks";

/** How it's going, on the page What Aina learns in Maths (CURR-7, CURR-8, CURR-11). */

const PROGRESS = "**/api/children/*/progress?subject=maths";
const MISSING = "We can't show how it's going right now, but everything to learn is here.";

test("without progress the list still opens, says so, and can try again", async ({ page }) => {
  await newParent(page);
  await addChildren(page, [AINA]);
  await page.route(PROGRESS, (route) => route.abort());
  await page.goto("/parent");
  await page.getByRole("link", { name: "What Aina learns in Maths" }).click();
  await expect(page.getByText(MISSING)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Money" })).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
  }
  await setTextSize(page, 100);
  const again = page.getByRole("button", { name: "Try again" });
  await again.click();
  await expect(again).toBeFocused();
  await expect(page.getByText(MISSING)).toBeVisible();

  await page.unroute(PROGRESS);
  await again.click();
  await expect(page.getByText(MISSING)).toBeHidden();
  await expect(page.getByRole("navigation", { name: /Tap a flower/ })).toBeFocused();
});

type Goal = { code: string; practice: "game" | "together" };
type List = { areas: { topics: { objectives: Goal[] }[] }[] };
/** The goals of Year 3 that a game can practise */
async function goalsFor(page: Page) {
  const list = (await (await page.request.get("/api/syllabus/maths?year=3")).json()) as List;
  return list.areas
    .flatMap(({ topics }) => topics)
    .flatMap(({ objectives }) => objectives)
    .filter(({ practice }) => practice === "game");
}
const line = (page: Page, code: string) =>
  page.getByRole("region").getByRole("listitem").filter({ hasText: code });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const mapOf = (page: Page, name: string) =>
  page.getByRole("link", { name: `What ${name} learns in Maths` });

test("a parent taps a goal, the child plays the game, and the goal opens on the map", async ({
  page,
}) => {
  test.setTimeout(180_000); // Two whole games, at the pace of a child
  await page.emulateMedia({ reducedMotion: "reduce" });
  const parent = await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA, DANISH]);
  const [goal] = await goalsFor(page);
  if (!goal) throw new Error("There are no goals");
  await page.goto("/parent");
  await mapOf(page, "Aina").click();
  await expect(page.getByText("Aina hasn't practised any of this yet.")).toBeVisible();
  await expect(line(page, goal.code)).toContainText("Not practised yet");

  await line(page, goal.code).getByRole("link").click();
  await expect(page.getByText("1 of 3 picked.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/make#${aina}$`));
  // Back leads to the same line, and forward to the goal they picked.
  await page.goBack();
  await expect(line(page, goal.code).getByRole("link")).toBeFocused();
  await expect(line(page, goal.code)).toBeInViewport({ ratio: 1 });
  await page.goForward();
  await expect(page.getByText("1 of 3 picked.")).toBeVisible();
  await button(page, "Make this game").click();
  await expect(page.getByRole("heading", { level: 1, name: /is ready!$/ })).toBeVisible({
    timeout: 60_000,
  });
  await button(page, "Put in Aina's nest").click();
  await expect(page.getByRole("status").filter({ hasText: "Aina" })).toBeVisible();

  const [made] = (await (await page.request.get("/api/games")).json()) as Game[];
  const game = (await (await page.request.get(`/api/games/${made?.id ?? ""}`)).json()) as Game;
  await button(page, "Back to nests").click();
  await button(page, "Children's area").click();
  await enterAs(page, AINA);
  await page.getByRole("button", { name: `${game.title}, Maths. New` }).click();
  await playThrough(page, game);
  await button(page, "Play again").click();
  await button(page, "Back").click();
  await page.getByRole("button", { name: new RegExp(`^${game.title}.*3 of 3 stars`) }).click();
  await playThrough(page, game);
  await expect(button(page, "Play again")).toBeVisible();

  await page.goto("/parent");
  await typeIn(page.getByLabel("Your password"), parent.password);
  await page.getByLabel("Your password").press("Enter");
  await mapOf(page, "Aina").click();
  await expect(page.getByText(/Aina is doing well at 1 thing/)).toBeVisible();
  await expect(line(page, goal.code)).toContainText(
    /Doing well: \d+ of \d+ right in the last 2 plays/,
  );

  // The other child's own marks
  await page.goto("/parent");
  await page.getByRole("button", { name: /^Danish/ }).click();
  await mapOf(page, "Danish").click();
  await expect(page.getByText("Danish hasn't practised any of this yet.")).toBeVisible();
});

/** Some goals of each state, and the longest words a line can have. */
async function giveMarks(page: Page, wait: Promise<void> = Promise.resolve()) {
  const goals = await goalsFor(page);
  const marks = goals.slice(0, 24).map(({ code }, i) => ({
    code,
    state: i % 3 === 0 ? "doing_well" : "practising",
    ...(i % 5 === 1 ? { right: 3, asked: 4, plays: 1 } : { right: 113, asked: 120, plays: 10 }),
    last_played: "2026-12-28T09:30:00Z",
  }));
  await page.route(PROGRESS, async (route) => {
    await wait;
    await route.fulfill({ json: { goals: marks } });
  });
}

test("the map fits every screen, also with large text, and in another year", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  await giveMarks(page);
  await page.goto(`/syllabus#${aina}/maths`);
  const sentence = page.getByText(/^Aina is doing well at 8 things, is practising 16, and hasn't/);
  await expect(sentence).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, [320, 390, 768, 1024, 1440, 2560]);
  }
  await setTextSize(page, 100);
  await expectDarkWordsInTheSky(page);
  await page.getByRole("link", { name: "Year 4" }).click();
  await expect(page.getByText("Aina hasn't practised any of this yet.")).toBeVisible();
  await expect(page.getByRole("region").getByRole("link")).toHaveCount(0);
  await expectNothingCutOff(page);
});

test("picking what a game practises shows the same marks, and fits every screen", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  await giveMarks(page);
  await page.goto(`/make#${aina}/goals`);
  const [first, second] = await goalsFor(page);
  if (!first || !second) throw new Error("There are too few goals");
  await expect(line(page, first.code)).toContainText("Doing well: 113 of 120 right in the last 10");
  await expect(line(page, second.code)).toContainText("Practising: 3 of 4 right so far");
  await line(page, first.code).getByRole("checkbox").check();
  await expect(page.getByText("1 of 3 picked")).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, [320, 390, 768, 1024, 1440, 2560]);
  }
});

test("nothing moves under a finger when the marks come late, or from year to year", async ({
  page,
}) => {
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  let arrive = () => {};
  await giveMarks(page, new Promise((resolve) => (arrive = resolve)));
  await page.goto(`/syllabus#${aina}/maths`);
  await expect(page.getByRole("heading", { name: "Money" })).toBeVisible();
  const third = page.getByRole("link", { name: "Year 3" });
  const flower = page
    .getByRole("navigation", { name: /Tap a flower/ })
    .getByRole("listitem")
    .first();
  const places = async () => [await third.boundingBox(), (await flower.boundingBox())?.y];
  const before = await places();
  await expect(page.getByText("Not practised yet")).toHaveCount(0);
  arrive();
  await expect(page.getByText(/^Aina is doing well at/)).toBeVisible();
  expect(await places()).toEqual(before);
  await page.getByRole("link", { name: "Year 4" }).click();
  await expect(page.getByText("Aina hasn't practised any of this yet.")).toBeVisible();
  expect(await third.boundingBox()).toEqual(before[0]);
});

test("the line someone is reading stays where it is when the marks come late", async ({ page }) => {
  test.setTimeout(120_000);
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  for (const path of [`/syllabus#${aina}/maths`, `/make#${aina}/goals`])
    for (const width of [390, 768, 1024, 1440]) {
      const where = `${path.slice(0, 5)} at ${String(width)} px`;
      await page.setViewportSize({ width, height: 844 });
      let arrive = () => {};
      await page.unroute(PROGRESS);
      await giveMarks(page, new Promise((resolve) => (arrive = resolve)));
      await page.goto("/parent");
      await page.goto(path);
      await page.getByRole("heading", { name: "Money" }).scrollIntoViewIfNeeded();
      const read = await page.evaluateHandle(() => {
        // On a wide screen there are two columns, and only the left one can stay.
        const isLeft = (it: Element) => it.getBoundingClientRect().left < window.innerWidth / 3;
        const [line] = [...document.querySelectorAll("section li")].filter(isLeft).slice(-9);
        if (!line) throw new Error("There are no lines");
        // Its own middle in the middle of the screen
        const { top, height } = line.getBoundingClientRect();
        window.scrollBy(0, top + height / 2 - window.innerHeight / 2);
        return line;
      });
      const before = await read.boundingBox();
      arrive();
      await expect(page.getByText(/right in the last 10 plays/).first()).toBeVisible();
      await page.waitForTimeout(100); // The browser may still move the page itself.
      const after = await read.boundingBox();
      expect.soft(Math.abs((after?.y ?? 0) - (before?.y ?? 0)), where).toBeLessThan(2);
    }
});
