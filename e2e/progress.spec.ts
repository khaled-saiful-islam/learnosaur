import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause, typeIn } from "./family";
import { playThrough, type Game } from "./games";
import { expectDarkWordsInTheSky, expectNothingCutOff, setTextSize } from "./looks";
import {
  listOf,
  NEXT,
  openTopic,
  show,
  showGoal,
  topicButton,
  topicList,
  type Goal,
} from "./topics";

/** How it's going, on the page What Aina learns in Maths (CURR-7, CURR-8, CURR-11). */

const PROGRESS = "**/api/children/*/progress?subject=maths";
const MISSING = "We can't show how it's going right now, but everything to learn is here.";

test("without progress the list still opens, says so, and can try again", async ({ page }) => {
  await newParent(page);
  await addChildren(page, [AINA]);
  await page.route(PROGRESS, (route) => route.abort());
  await page.goto("/parent");
  await page.getByRole("link", { name: "What Aina learns" }).click();
  await expect(page.getByText(MISSING)).toBeVisible();
  await expect((await show(page, "Money")).getByRole("listitem").first()).toBeVisible();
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
  await expect(page.locator(":focus")).toContainText("Aina hasn't practised any of this yet.");
});

/** The goals of Year 3 that a game can practise */
const goalsFor = async (page: Page) =>
  (await listOf(page)).goals.filter(({ practice }) => practice === "game");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const mapOf = (page: Page, name: string) => page.getByRole("link", { name: `What ${name} learns` });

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
  const line = await showGoal(page, goal.code);
  await expect(line).toContainText("Not practised yet");

  await line.getByRole("link").click();
  await expect(page.getByText("1 of 3 picked.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/make#${aina}$`));
  // Back leads to the same line, and forward to the goal they picked.
  await page.goBack();
  await expect(line.getByRole("link")).toBeFocused();
  await expect(line).toBeInViewport({ ratio: 1 });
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
  await pause(page); // The egg may lie where the last key was.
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
  await expect(page.getByText(/^Aina: 1 doing well, \d+ not practised yet$/)).toBeVisible();
  await expect(await showGoal(page, goal.code)).toContainText(/Doing well: \d+ of \d+ right/);

  // The other child's own marks
  await page.goto("/parent");
  await page.getByRole("button", { name: /^Danish/ }).click();
  await mapOf(page, "Danish").click();
  await expect(page.getByText("Danish hasn't practised any of this yet.")).toBeVisible();
});

/** Words of a goal, for a pattern: they may have brackets. */
const plain = (words: string) => words.replaceAll(/[^\w\s]/g, ".");
/** What the first 24 goals add up to */
const COUNTED = /^Aina: 8 doing well, 16 practising, \d+ not practised yet$/;
/** Some goals of each state, and the longest words a line can have. */
async function giveMarks(page: Page, wait: Promise<void> = Promise.resolve()) {
  const goals = await goalsFor(page);
  const marks = goals.slice(0, 24).map(({ code }, i) => ({
    code,
    state: i % 3 === 0 ? "doing_well" : "practising",
    right: 113,
    asked: 120,
    plays: 10,
    ...(i % 5 === 1 && { right: 3, asked: 4, plays: 1 }),
    ...(i % 5 === 2 && { right: 60 + i }),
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
  await expect(page.getByText(COUNTED)).toBeVisible();
  // What's hard, the longest topic, and one with the longest marks
  for (const name of [NEXT, (await listOf(page)).longest.name, "Money"]) {
    await show(page, name);
    for (const percent of [200, 100]) {
      await setTextSize(page, percent);
      await expectNothingCutOff(page, [320, 390, 768, 1024, 1440, 2560]);
    }
  }
  await setTextSize(page, 100);
  await expectDarkWordsInTheSky(page);
  await page.getByRole("link", { name: "Year 4" }).click();
  await expect(page.getByText("Aina hasn't practised any of this yet.")).toBeVisible();
  await show(page);
  await expect(openTopic(page)).toContainText("Games are always for Aina's own year, Year 3.");
  await expect(openTopic(page).getByRole("link")).toHaveCount(0);
  await expectNothingCutOff(page);
});

/** One part of Practise next */
const part = (page: Page, name: "What's hardest so far" | "New to try") =>
  page.getByRole("region", { name: NEXT }).getByRole("list", { name });
const makeFrom = (page: Page, { words }: Goal) =>
  page.getByRole("link", { name: `Make a game: ${words}`, exact: true });

test("what's hardest and what's new are there first, each with a game one tap away", async ({
  page,
}) => {
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  await giveMarks(page);
  await page.goto(`/syllabus#${aina}/maths`);
  const all = await goalsFor(page);
  const hard = all.filter((_, i) => [2, 7, 17].includes(i));
  await expect(part(page, "What's hardest so far").getByRole("listitem")).toHaveText(
    hard.map(({ words }) => new RegExp(`${plain(words)}.*Practising.*of 120 right`)),
  );
  await expect(part(page, "New to try").getByRole("listitem")).toHaveText(
    all.slice(24, 27).map(({ words }) => new RegExp(`${plain(words)}.*Not practised yet`)),
  );
  const [first] = hard;
  if (!first) throw new Error("There are too few goals");
  await expect(makeFrom(page, first)).toBeInViewport({ ratio: 1 });
  await makeFrom(page, first).click();
  await expect(page.getByText("1 of 3 picked.")).toBeVisible();
});

/** For the goals of Year 3: all of them go well, except these. */
async function giveAll(page: Page, others: Record<string, [right: number, asked: number]>) {
  const goals = (await goalsFor(page)).map(({ code }) => {
    const [right, asked] = others[code] ?? [19, 20];
    const state = others[code] ? "practising" : "doing_well";
    return { code, state, right, asked, plays: 2, last_played: "2026-12-28T09:30:00Z" };
  });
  await page.unroute(PROGRESS);
  await page.route(PROGRESS, (route) => route.fulfill({ json: { goals } }));
}
/** The page is still moving on the way in or back, for a moment. And who comes back is left alone. */
const settled = (page: Page) => page.waitForTimeout(2_300);

for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [2560, 1267],
] as const)
  test(`Back from Practise next leads to the same goal there, at ${String(width)} px`, async ({
    page,
  }) => {
    test.skip(test.info().project.name === "phone", "It looks at every width itself.");
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await newParent(page);
    const [aina = ""] = await addChildren(page, [AINA]);
    await giveMarks(page);
    await page.goto("/parent");
    await page.goto(`/syllabus#${aina}/maths`);
    const all = await goalsFor(page);
    // The first one and the last one of the sheet
    for (const goal of [all[2], all[26]]) {
      if (!goal) throw new Error("There are too few goals");
      const make = makeFrom(page, goal);
      await make.click();
      await expect(page.getByText("1 of 3 picked.")).toBeVisible();
      await page.goBack();
      await expect(make).toBeFocused();
      await settled(page);
      await expect(part(page, "New to try")).toBeVisible();
      await expect(make).toBeFocused();
      // On a phone each topic is a line of the list too.
      const line = openTopic(page).getByRole("listitem").filter({ has: make });
      await expect(line).toBeInViewport({ ratio: 1 });
      const isFree = await line.evaluate((it) => {
        const { left, right, top } = it.getBoundingClientRect();
        return it.contains(document.elementFromPoint((left + right) / 2, top + 3));
      });
      expect(isFree, "nothing lies over it").toBe(true);
    }
    // Meanwhile that goal went well, so it stands only in its own topic now.
    const [, , goal] = all;
    if (!goal) throw new Error("There are too few goals");
    await makeFrom(page, goal).click();
    await expect(page.getByText("1 of 3 picked.")).toBeVisible();
    await giveAll(page, { [all[5]?.code ?? ""]: [9, 20] });
    await page.goBack();
    await expect(makeFrom(page, goal)).toBeFocused();
    await settled(page);
    await expect(page.getByRole("region", { name: NEXT })).toHaveCount(0);
    await expect(makeFrom(page, goal)).toBeFocused();
    await expect(makeFrom(page, goal)).toBeInViewport({ ratio: 1 });
  });

test("when a parent comes back to the page, Practise next is new, and what they read stays", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  const all = await goalsFor(page);
  const { longest } = await listOf(page);
  const [one, two] = [all[1], all[4]];
  if (!one || !two) throw new Error("There are too few goals");
  const lookAgain = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await giveAll(page, {});
    await page.goto("/parent");
    await page.goto(`/syllabus#${aina}/maths`);
    // Everything was practised and nothing is hard, so there's nothing to point out.
    await expect(page.getByText("Aina is doing well at all of this.")).toBeVisible();
    await expect(topicButton(page, NEXT)).toHaveCount(0);
    const topic = await show(page, longest.name);
    const line = topic.getByRole("listitem").nth(4);
    await line.evaluate((it) => {
      const { top, height } = it.getBoundingClientRect();
      window.scrollBy(0, top + height / 2 - window.innerHeight / 2);
    });
    const before = await line.boundingBox();
    await giveAll(page, { [one.code]: [9, 20] });
    await lookAgain();
    await expect(topicButton(page, NEXT)).toHaveCount(1);
    const after = await line.boundingBox();
    const moved = Math.abs((after?.y ?? 0) - (before?.y ?? 0));
    expect(moved, `at ${String(width)} px`).toBeLessThan(2);
    await expect(topic).toBeVisible();

    await show(page, NEXT);
    await expect(part(page, "What's hardest so far").getByRole("listitem")).toHaveCount(1);
    await expect(makeFrom(page, one)).toBeVisible();
    // While it's open too
    await giveAll(page, { [two.code]: [3, 20] });
    await lookAgain();
    await expect(makeFrom(page, two)).toBeVisible();
    await expect(makeFrom(page, one)).toHaveCount(0);
  }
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
  await expect(await showGoal(page, second.code)).toContainText("Practising: 3 of 4 right so far");
  const line = await showGoal(page, first.code);
  await expect(line).toContainText("Doing well: 113 of 120 right");
  await line.getByRole("checkbox").check();
  await expect(topicList(page).getByRole("button", { name: /1 picked$/ })).toHaveCount(1);
  await expect(page.getByText("1 of 3 picked")).toBeVisible();
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, [320, 390, 768, 1024, 1440, 2560]);
  }
  await setTextSize(page, 100);
  // What's hardest and what's new can be picked too. On yellow the small words are still dark.
  const next = (await show(page, NEXT)).getByRole("listitem");
  await expect(next).toHaveCount(6);
  await next.first().getByRole("checkbox").check();
  await expect(page.getByText("2 of 3 picked")).toBeVisible();
  await expect.poll(() => next.first().evaluate(palest)).toBeGreaterThanOrEqual(4.5);
  await expectNothingCutOff(page, [320, 390, 768, 1024, 1440, 2560]);
});

/** The contrast of the palest words in a line that has a colour of its own */
function palest(line: Element): number {
  const light = (colour: string) => {
    const [r = 0, g = 0, b = 0] = (colour.match(/[\d.]+/g) ?? []).map((part) => {
      const share = Number(part) / 255;
      return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ground = light(getComputedStyle(line.querySelector("label") ?? line).backgroundColor);
  const contrasts = [...line.querySelectorAll("span")]
    .filter((part) => [...part.childNodes].some((node) => node.nodeType === 3 && node.textContent))
    .map((part) => light(getComputedStyle(part).color))
    .map((words) => (Math.max(words, ground) + 0.05) / (Math.min(words, ground) + 0.05));
  return Math.min(...contrasts);
}

test("on a phone, picking a goal moves nothing under the finger", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  await giveMarks(page);
  await page.goto(`/make#${aina}/goals`);
  const { topics } = await listOf(page);
  for (const { name, objectives } of topics) {
    if (objectives.every(({ practice }) => practice === "together")) continue;
    const goal = (await show(page, name)).getByRole("checkbox").first();
    await goal.scrollIntoViewIfNeeded();
    const before = await goal.boundingBox();
    await goal.check();
    await expect(page.getByText("1 of 3 picked")).toBeVisible();
    expect(await goal.boundingBox(), name).toEqual(before);
    await pause(page);
    await goal.uncheck();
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
  await expect(topicButton(page, "Money")).toBeVisible();
  const third = page.getByRole("link", { name: "Year 3" });
  const [topic] = (await listOf(page)).topics;
  const first = topicButton(page, topic?.name ?? "");
  const last = topicList(page).getByRole("button").last();
  const places = async () => [
    await third.boundingBox(),
    await first.boundingBox(),
    await last.boundingBox(),
  ];
  const before = await places();
  await expect(page.getByText(/not practised yet/i)).toHaveCount(0);
  arrive();
  await expect(page.getByText(COUNTED)).toBeVisible();
  // What's hard has come in above the topics, where its place was kept.
  await expect(topicButton(page, NEXT)).toBeInViewport({ ratio: 1 });
  expect(await places()).toEqual(before);
  await page.getByRole("link", { name: "Year 4" }).click();
  await expect(page.getByText("Aina hasn't practised any of this yet.")).toBeVisible();
  expect(await third.boundingBox()).toEqual(before[0]);
});

test("with a long name the title keeps its height, so another year or subject moves nothing", async ({
  page,
}) => {
  await newParent(page);
  const [max = ""] = await addChildren(page, [{ ...AINA, nickname: "Maximilian James" }]);
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/syllabus#${max}/maths`);
    const third = page.getByRole("link", { name: "Year 3" });
    await expect(third).toBeVisible();
    const before = await third.boundingBox();
    await page.getByRole("link", { name: "Year 4" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What Year 4 learns in Maths");
    expect(await third.boundingBox(), `another year at ${String(width)}`).toEqual(before);
    await page.getByRole("link", { name: "English" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/English$/);
    expect(await third.boundingBox(), `another subject at ${String(width)}`).toEqual(before);
  }
});

test("the line someone is reading stays where it is when the marks come late", async ({ page }) => {
  test.setTimeout(120_000);
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  const { topics } = await listOf(page);
  const goals = (await goalsFor(page)).slice(0, 24).map(({ code }) => code);
  // The one with the most marks to come: each may make its line longer.
  const marksIn = (topic: (typeof topics)[number]) =>
    topic.objectives.filter(({ code }) => goals.includes(code)).length;
  const [topic] = topics.toSorted((a, b) => marksIn(b) - marksIn(a));
  if (!topic) throw new Error("There are no topics");
  for (const path of [`/syllabus#${aina}/maths`, `/make#${aina}/goals`])
    for (const width of [390, 768, 1024, 1440]) {
      const where = `${path.slice(0, 5)} at ${String(width)} px`;
      await page.setViewportSize({ width, height: 844 });
      let arrive = () => {};
      await page.unroute(PROGRESS);
      await giveMarks(page, new Promise((resolve) => (arrive = resolve)));
      await page.goto("/parent");
      await page.goto(path);
      await show(page, topic.name);
      const read = await openTopic(page).evaluateHandle(async (part) => {
        const [line] = [...part.querySelectorAll("li")].slice(-4);
        if (!line) throw new Error("There are no lines");
        // The sheet has just come in.
        await Promise.all(document.getAnimations().map((each) => each.finished.catch(() => null)));
        // Its own middle in the middle of the screen
        const { top, height } = line.getBoundingClientRect();
        window.scrollBy(0, top + height / 2 - window.innerHeight / 2);
        return line;
      });
      const before = await read.boundingBox();
      arrive();
      await expect(page.getByText(/^113 of 120 right$/).first()).toBeVisible();
      await page.waitForTimeout(100); // The browser may still move the page itself.
      const after = await read.boundingBox();
      expect.soft(Math.abs((after?.y ?? 0) - (before?.y ?? 0)), where).toBeLessThan(2);
    }
});
