import { expect, test, type Locator, type Page } from "@playwright/test";
import { pause } from "./family";
import { flowersNow, playThrough, stonesNow, type Game } from "./games";
import { expectNothingCutOff, setTextSize } from "./looks";

/**
 * The two games where a child picks one of a few, on the page that plays every sample. How a child
 * gets to a game is tested elsewhere.
 */

type Sample = Pick<Game, "title" | "content">;
type Kind = "spot" | "quick";
const KINDS: Kind[] = ["spot", "quick"];
const LIST = { spot: "Stones", quick: "Flowers" };
const FINISHED = { spot: "Every fossil is awake!", quick: "You ran all the way home!" };

const asGame = (sample: Sample): Game => ({ id: "", year: 0, shared_with: [], ...sample });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const choices = (page: Page, kind: Kind) =>
  page.getByRole("list", { name: LIST[kind] }).locator("[data-stone], [data-flower]");
/** The question and its choices. Two questions in a row can have the same choices. */
const shown = async (page: Page, kind: Kind) => [
  await page.getByRole("heading", { level: 2 }).textContent(),
  ...(await choices(page, kind).evaluateAll((all) => all.map((it) => it.ariaLabel))),
];
const stars = (page: Page, count: number) =>
  expect(page.getByRole("img", { name: `${String(count)} of 3 stars` })).toBeVisible();

/** Open a sample. The page has read it from the same file. */
async function open(page: Page, kind: Kind, year: 1 | 3, listen = false): Promise<Game> {
  const file = page.waitForResponse((reply) => reply.url().includes(`${kind}-year${String(year)}`));
  await page.goto(`/try/?game=${kind}-${String(year)}${listen ? "&listen" : ""}`);
  const module = await (await file).text();
  const text = await page.evaluate(async (code) => {
    const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
    const it = (await import(url)) as { default: unknown };
    return JSON.stringify(it.default);
  }, module);
  return asGame(JSON.parse(text) as Sample);
}

const WIDE = "Honorificabilitudinitatibus";
const fill = (start: string, length: number) =>
  `${start} ${"and then a little more ".repeat(10)}`.slice(0, length - 1).trimEnd() + ".";

/** As long and as many as the server allows: 80 letters, 160 for a reason, and 24 items. */
function longest(kind: Kind, count: number): Sample {
  const texts = [
    fill("The first one has as many words as we allow", 80),
    WIDE,
    fill("Another one with as many words as we allow", 80),
    "1,000,000,000 + 1 = 1,000,000,001",
  ].slice(0, count);
  const each = Array.from({ length: 24 }, (_, i) => ({
    id: `i${String(i + 1)}`,
    ask: fill(`Number ${String(i)}: read all of these slowly`, 80),
    why: fill(`Reason ${String(i)}: look at it again`, 160),
    ...(kind === "spot"
      ? {
          lines: texts.map((text, n) => (n === 0 ? fill(`Stone ${String(i)} is wrong`, 80) : text)),
          wrong: 0,
          fix: fill(`Stone ${String(i)} is right`, 80),
        }
      : { choices: texts, answer: 0 }),
  }));
  const content = { type: kind, items: each } as unknown as Game["content"];
  return { title: fill("The longest title of a game", 80), content };
}

/** Put it where a sample would be. */
async function openLongest(page: Page, kind: Kind, count: number, listen = true) {
  const sample = longest(kind, count);
  await page.route(new RegExp(`${kind}-year3\\.json`), (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `export default ${JSON.stringify({ ...sample, subject: "maths", year: 3, level: "medium" })}`,
    }),
  );
  await page.goto(`/try/?game=${kind}-3${listen ? "&listen" : ""}`);
  await button(page, "Play").click();
  // "Play" is where the middle flower will be.
  await pause(page);
  return asGame(sample);
}

/** What to pick now */
async function now(page: Page, { content }: Game) {
  if (content.type === "spot") {
    const { mistake, fine } = await stonesNow(page, content.items);
    return { right: mistake, wrong: fine };
  }
  if (content.type === "quick") return flowersNow(page, content.items);
  throw new Error(`Not here: ${content.type}`);
}

/** What's left of real phones between the browser's own bars, also held sideways */
const PHONES = [
  [390, 664],
  [375, 553],
  [360, 560],
  [844, 390],
  [740, 360],
] as const;
test("three stones or flowers are on a small phone's screen from the start", async ({ page }) => {
  for (const kind of KINDS)
    for (const year of [1, 3] as const)
      for (const [width, height] of PHONES) {
        await page.setViewportSize({ width, height });
        await page.goto(`/try/?game=${kind}-${String(year)}`);
        await button(page, "Play").click();
        await expect(choices(page, kind).first()).toBeVisible();
        const where = `${kind}, Year ${String(year)}, at ${String(width)} x ${String(height)}`;
        // Sideways on the lowest phone, a third one can't be there completely, but nobody misses it.
        // One question has four stones. For the last one, a child scrolls.
        for (const choice of (await choices(page, kind).all()).slice(0, 3))
          await expect.soft(choice, where).toBeInViewport({ ratio: height < 390 ? 0.5 : 0.95 });
      }
});

for (const kind of KINDS) {
  test.describe(kind, () => {
    test("can be played from start to finish, with movement", async ({ page }, { project }) => {
      test.setTimeout(90_000);
      const game = await open(page, kind, 3);
      await button(page, "Play").click();
      const first = await now(page, game);
      await pause(page);
      const touch = (it: Locator) => (project.use.hasTouch ? it.tap() : it.click());
      await touch(button(page, first.wrong));
      await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
      await page.waitForTimeout(1_000);
      await touch(button(page, first.right));
      await expect(page.getByRole("img", { name: /^1 of \d+ done$/ })).toBeVisible();
      await page.reload();
      await playThrough(page, game, 1);
      await expect(page.getByRole("heading", { name: FINISHED[kind] })).toBeVisible();
      await stars(page, 2);
      const result = JSON.parse((await page.getByTestId("result").textContent()) ?? "") as object;
      const tries = Object.values(result) as number[];
      expect(tries.filter((it) => it !== 1)).toEqual([2]);
      await button(page, "Play again").click();
      await expect(choices(page, kind).first()).toBeVisible();
    });

    test("can be played with the keyboard alone", async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const game = await open(page, kind, 1, true);
      await button(page, "Play").focus();
      await page.keyboard.press("Enter");
      const { content } = game;
      if (content.type !== "spot" && content.type !== "quick") throw new Error("Not here");
      for (let i = 0; i < content.items.length; i++) {
        const { right } = await now(page, game);
        const before = await shown(page, kind);
        for (let tabs = 0; tabs < 9; tabs++) {
          if (await button(page, right).evaluate((it) => it === document.activeElement)) break;
          await page.keyboard.press("Tab");
        }
        await expect(button(page, right)).toBeFocused();
        await page.keyboard.press("Enter");
        const isLast = i === content.items.length - 1;
        if (isLast) break;
        if (kind === "spot") {
          // The same stone, with the right line on it now
          await page.waitForTimeout(700);
          await page.keyboard.press("Enter");
        }
        await expect.poll(() => shown(page, kind)).not.toEqual(before);
        await expect(choices(page, kind).first()).toBeFocused();
      }
      await expect(page.getByRole("heading", { name: FINISHED[kind] })).toBeFocused();
      await stars(page, 3);
    });

    test("hearing something is never an answer", async ({ page }) => {
      const game = await open(page, kind, 1, true);
      await button(page, "Play").click();
      const { right, wrong } = await now(page, game);
      for (const name of ["Hear the question", `Hear "${right}"`, `Hear "${wrong}"`])
        await button(page, name).click();
      await expect(page.getByRole("img", { name: /^0 of \d+ done$/ })).toBeVisible();
      await expect(page.getByText("Not quite. Have another look.")).toHaveCount(0);
    });

    test("everything to tap is big enough for a small finger", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, kind, 1, true);
      await button(page, "Play").click();
      for (const [width, height] of [
        [320, 568],
        [390, 844],
        [768, 1024],
        [1440, 900],
        [844, 390],
      ] as const) {
        await page.setViewportSize({ width, height });
        const buttons = page.getByRole("list", { name: LIST[kind] }).getByRole("button");
        for (const it of await buttons.all()) {
          const box = await it.boundingBox();
          const least = Math.min(box?.width ?? 0, box?.height ?? 0);
          expect.soft(least, `at ${String(width)} x ${String(height)}`).toBeGreaterThanOrEqual(64);
        }
      }
    });

    for (const year of [1, 3] as const)
      test(`every question of Year ${String(year)} fits a phone and a tablet`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.emulateMedia({ reducedMotion: "reduce" });
        const game = await open(page, kind, year);
        await button(page, "Play").click();
        await pause(page);
        const { items } = game.content as { items: unknown[] };
        for (let i = 0; i < items.length; i++) {
          await expectNothingCutOff(page, [320, 390, 768]);
          const { right } = await now(page, game);
          const before = await shown(page, kind);
          await button(page, right).click();
          if (i < items.length - 1) await expect.poll(() => shown(page, kind)).not.toEqual(before);
          await pause(page);
          if (kind === "spot" && i < items.length - 1) {
            // Someone who has read the right line taps to go on. Not sooner than after 0.6 s.
            await page.waitForTimeout(150);
            await choices(page, kind).first().click();
            await pause(page);
          }
        }
      });

    for (const count of [2, 3, 4])
      test(`nothing is cut off, with ${String(count)} of the longest`, async ({ page }) => {
        test.setTimeout(60_000);
        await page.emulateMedia({ reducedMotion: "reduce" });
        const game = await openLongest(page, kind, count);
        await expectNothingCutOff(page);
        const { right, wrong } = await now(page, game);
        // It may lie where Play was a moment ago, and the app holds a second tap back.
        await pause(page);
        await button(page, wrong).click();
        await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
        await expectNothingCutOff(page);
        await setTextSize(page, 200);
        await expectNothingCutOff(page);
        await setTextSize(page, 100);
        await expectAllInside(page, kind);
        await button(page, right).click();
        if (kind === "spot") await expectNothingCutOff(page);
      });
  });
}

/** On a phone that's held sideways: words stay inside their stone or flower, and side by side. */
async function expectAllInside(page: Page, kind: Kind) {
  const before = page.viewportSize();
  await page.setViewportSize({ width: 844, height: 390 });
  const problems = await choices(page, kind).evaluateAll((all) => {
    const boxes = all.map((it) => it.getBoundingClientRect());
    return all.flatMap((it, i) => {
      const box = boxes[i] as DOMRect;
      const words = document.createRange();
      words.selectNodeContents(it);
      const outside = [...words.getClientRects()].some(
        ({ left, right }) => left < box.left - 1 || right > box.right + 1,
      );
      const covers = boxes
        .slice(i + 1)
        .some(
          (other) =>
            Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 &&
            Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 1,
        );
      const offPage = box.left < 0 || box.right > document.documentElement.clientWidth;
      return outside || covers || offPage ? [it.ariaLabel] : [];
    });
  });
  expect(problems).toEqual([]);
  if (before) await page.setViewportSize(before);
}
