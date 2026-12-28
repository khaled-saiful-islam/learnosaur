import { expect, test, type Locator, type Page } from "@playwright/test";
import { addChildren, AINA, enterAs, newParent, pause } from "./family";
import {
  bringTogether,
  gameCalled,
  giveSamples,
  half,
  plate,
  playThrough,
  putOn,
  share,
  wordsIn,
} from "./games";
import { expectNothingCutOff, setTextSize } from "./looks";

/** Every game can be tried at /try/, on the development server only. */
const TWINS = "/try/?game=match-3";
const ONE_MORE = "/try/?game=match-1&listen";
const LINE_UP = "/try/?game=order-3";
const STEPS = "/try/?game=order-1&listen";

const question = (page: Page) => page.getByRole("heading", { level: 2 });
const progress = (page: Page) => page.getByRole("img", { name: / done$/ });
/** "3 of 12 done" */
const isDone = (count: number) => new RegExp(`^${String(count)} of \\d+ done$`);
const notQuite = (page: Page) => page.getByText("Not quite. Have another look.");
const familyIsHere = (page: Page) =>
  page.getByRole("heading", { name: "The whole family is here!" });
const platesAreBack = (page: Page) =>
  page.getByRole("heading", { name: "All the plates are back!" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const onItsBack = (page: Page) => page.locator("[data-slot]:not([aria-hidden])");

async function start(page: Page, address: string) {
  await page.goto(address);
  await page.getByRole("button", { name: "Play" }).click();
  await expect(question(page)).toBeVisible();
  await pause(page); // Nobody has read the question yet, so a tap doesn't count.
}
const total = async (page: Page) =>
  Number(/of (\d+)/.exec((await progress(page).getAttribute("aria-label")) ?? "")?.[1]);

const LONG_WORD = "Honorificabilitudinitatibus";
/** Whether two halves belong together, worked out from what they say, as a child does it */
function fits(top: string, bottom: string): boolean {
  const times = /^(\d+) × (\d+)$/.exec(top);
  const oneMore = /^1 more than (\d+)$/.exec(top);
  const whale = /^Top (\d+) /.exec(top);
  if (whale) return bottom === String(Number(whale[1]) * 4);
  if (top.startsWith(LONG_WORD))
    return bottom.startsWith(`Bottom ${top.slice(LONG_WORD.length)} is`);
  if (times && bottom.startsWith(LONG_WORD)) return bottom === LONG_WORD + String(times[1]);
  if (times) return bottom === String(Number(times[1]) * Number(times[2]));
  return bottom === String(Number(oneMore?.[1]) + 1);
}
async function pairThere(page: Page) {
  await expect(page.locator('[data-half="top"]').first()).toBeVisible();
  const [tops, bottoms] = [await wordsIn(page, "Top halves"), await wordsIn(page, "Bottom halves")];
  const top = tops[0] ?? "";
  const right = bottoms.find((bottom) => fits(top, bottom));
  // For a moment, before the next ones come, there may be only one left.
  const wrong = bottoms.find((bottom) => !fits(top, bottom)) ?? "";
  if (!right) throw new Error(`Nothing fits "${top}" among ${bottoms.join(" | ")}`);
  return { top, right, wrong };
}
async function matchOne(page: Page) {
  const before = (await progress(page).getAttribute("aria-label")) ?? "";
  const { top, right } = await pairThere(page);
  await bringTogether(page, top, right);
  await expect(progress(page)).not.toHaveAccessibleName(before);
}

const STORY = ["First", LONG_WORD, "1,000", "Then", "Yes"];
/** The plates of the row that lies there now, in their right order */
async function rowThere(page: Page): Promise<string[]> {
  await expect(page.locator("[data-card]").first()).toBeVisible();
  const [ask, cards] = [await question(page).textContent(), await wordsIn(page, "Plates")];
  if (ask?.includes("story"))
    return STORY.flatMap((begins) => cards.filter((card) => card.startsWith(begins)));
  const smallestFirst = cards.toSorted((a, b) => Number(a) - Number(b));
  return ask === "Biggest first" ? smallestFirst.toReversed() : smallestFirst;
}
async function orderOne(page: Page) {
  const before = await progress(page).getAttribute("aria-label");
  for (const card of await rowThere(page)) await putOn(page, card);
  await expect(progress(page)).not.toHaveAccessibleName(before ?? "");
}
async function untilDone(page: Page, finish: Locator, one: (page: Page) => Promise<void>) {
  const all = await total(page);
  const label = (await progress(page).getAttribute("aria-label")) ?? "";
  for (let done = Number(/^\d+/.exec(label)?.[0]); done < all; done++) {
    await expect(progress(page)).toHaveAccessibleName(isDone(done));
    await one(page);
  }
  await expect(finish).toBeVisible();
}
/** How many tries each one took, as it would be saved */
async function triesOf(page: Page) {
  await page.getByText("The result that would be sent").click();
  const text = (await page.getByTestId("result").textContent()) ?? "";
  return Object.values(JSON.parse(text) as Record<string, number>).toSorted((a, b) => b - a);
}

test("a child matches every pair, sees why a move is wrong, gets stars and plays again", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await start(page, TWINS);
  const all = await total(page);
  const { top, wrong } = await pairThere(page);
  await bringTogether(page, top, wrong);
  await expect(notQuite(page)).toBeVisible();
  await expect(progress(page)).toHaveAccessibleName(isDone(0));

  await untilDone(page, familyIsHere(page), matchOne);
  await expect(page.getByTestId("baby")).toHaveCount(all);
  await expect(
    page.getByText(`${String(all - 1)} of ${String(all)} right first time`),
  ).toBeVisible();
  const tries = await triesOf(page);
  expect(tries).toEqual([2, ...Array<number>(all - 1).fill(1)]);

  await button(page, "Play again").click();
  await expect(progress(page)).toHaveAccessibleName(isDone(0));
  await expect(page.locator('[data-half="top"]')).toHaveCount(4);
});

test("a child puts every plate back, and one place is one wrong try at most", async ({ page }) => {
  test.setTimeout(180_000);
  await start(page, LINE_UP);
  const all = await total(page);
  const row = await rowThere(page);
  for (const wrong of row.slice(1, 3)) {
    await plate(page, wrong).click();
    await expect(notQuite(page)).toBeVisible();
    await page.waitForTimeout(1_100);
  }
  await expect(onItsBack(page)).toHaveCount(0);
  await putOn(page, row[0] ?? "");
  await expect(notQuite(page)).toBeHidden();
  await expect(progress(page)).toHaveAccessibleName(isDone(0));
  for (const card of row.slice(1)) await putOn(page, card);

  await untilDone(page, platesAreBack(page), orderOne);
  expect(await triesOf(page)).toEqual([2, ...Array<number>(all - 1).fill(1)]);
  await button(page, "Play again").click();
  await expect(progress(page)).toHaveAccessibleName(isDone(0));
  await expect(onItsBack(page)).toHaveCount(0);
});

test("a child finds both games in their nest, and their stars are saved", async ({ page }) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA]);
  const samples = await giveSamples(page);
  const games = ["Times table twins", "Number line-up"].map((title) => gameCalled(samples, title));
  for (const game of games) await share(page, game, [aina]);
  await page.goto("/parent");
  await button(page, "Children's area").click();
  await enterAs(page, AINA);
  for (const game of games) {
    await page.getByRole("button", { name: new RegExp(`^${game.title}.*New`) }).click();
    await playThrough(page, game, 2);
    await expect(page.getByRole("img", { name: "2 of 3 stars" })).toBeVisible();
    await button(page, "Done").click();
    await expect(
      page.getByRole("button", { name: new RegExp(`^${game.title}.*2 of 3 stars`) }),
    ).toBeVisible();
  }
});

type Point = { x: number; y: number };
async function middleOf(what: Locator): Promise<Point> {
  const box = await what.boundingBox();
  if (!box) throw new Error("It isn't on the page");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** With a finger on a phone, and with the mouse on a computer */
async function drag(page: Page, isPhone: boolean, what: Locator, to: Point) {
  const from = await middleOf(what);
  const steps = Array.from({ length: 12 }, (_, i) => ({
    x: from.x + ((to.x - from.x) * (i + 1)) / 12,
    y: from.y + ((to.y - from.y) * (i + 1)) / 12,
  }));
  if (!isPhone) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (const { x, y } of steps) await page.mouse.move(x, y);
    await page.mouse.up();
    return;
  }
  const phone = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: Point) =>
    phone.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
  await touch("touchStart", from);
  for (const step of steps) await touch("touchMove", step);
  await touch("touchEnd");
}
const isTouch = (hasTouch: boolean | undefined) => hasTouch === true;

test("a half can be dragged to the other, from above or below", async ({ page, hasTouch }) => {
  if (hasTouch) await page.setViewportSize({ width: 390, height: 664 });
  await start(page, TWINS);
  await page.waitForTimeout(900);
  const { top, right, wrong } = await pairThere(page);
  const [mine, other] = [half(page, "Top", top), half(page, "Bottom", right)];

  // Let go in the sky: nothing is lost, and nothing counts.
  await drag(page, isTouch(hasTouch), mine, { x: 190, y: 230 });
  await page.waitForTimeout(800);
  await expect(notQuite(page)).toBeHidden();
  await expect(mine).toHaveAttribute("aria-pressed", "false");
  await mine.press("Enter");
  await expect(mine).toHaveAttribute("aria-pressed", "true");

  await drag(page, isTouch(hasTouch), mine, await middleOf(half(page, "Bottom", wrong)));
  await expect(notQuite(page)).toBeVisible();
  await page.waitForTimeout(1_100);
  await drag(page, isTouch(hasTouch), other, await middleOf(mine));
  await expect(progress(page)).toHaveAccessibleName(isDone(1));
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a plate can be dragged to anywhere on its back", async ({ page, hasTouch }) => {
  if (hasTouch) await page.setViewportSize({ width: 390, height: 664 });
  await start(page, LINE_UP);
  await page.waitForTimeout(900);
  const [first = "", second = ""] = await rowThere(page);
  const back = page.locator("[data-back]");
  const box = await back.boundingBox();
  if (!box) throw new Error("There's no dinosaur");

  await drag(page, isTouch(hasTouch), plate(page, first), { x: box.x + box.width / 2, y: 60 });
  await page.waitForTimeout(800);
  await expect(onItsBack(page)).toHaveCount(0);
  await expect(notQuite(page)).toBeHidden();

  // Near its head, although the place is at its tail
  await drag(page, isTouch(hasTouch), plate(page, first), {
    x: box.x + box.width * 0.8,
    y: box.y + box.height * 0.5,
  });
  await expect(onItsBack(page)).toHaveText([first]);
  await page.waitForTimeout(500);
  await drag(page, isTouch(hasTouch), plate(page, second), await middleOf(back));
  await expect(onItsBack(page)).toHaveText([first, second]);
  // After a drag, a key still counts.
  await page.waitForTimeout(500);
  await plate(page, (await rowThere(page))[0] ?? "").press("Enter");
  await expect(onItsBack(page)).toHaveCount(3);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

/** Go to it with Tab, as someone without a mouse does, and press Enter. */
async function tabTo(page: Page, what: Locator) {
  await expect(what).toBeVisible();
  for (let i = 0; i < 40; i++) {
    if (await what.evaluate((it) => it === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never gets there");
}

for (const calm of [true, false])
  test(`both games can be played with the keyboard alone${calm ? ", with less movement" : ""}`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    if (calm) await page.emulateMedia({ reducedMotion: "reduce" });
    // The whole game when it's quick, or else the first few
    const rounds = async () => (calm ? await total(page) : 3);
    await page.goto(TWINS);
    await tabTo(page, button(page, "Play"));
    await page.keyboard.press("Enter");
    await expect(question(page)).toBeFocused();
    await pause(page);
    for (let done = 0, all = await rounds(); done < all; done++) {
      const { top, right } = await pairThere(page);
      await tabTo(page, half(page, "Top", top));
      await page.keyboard.press("Enter");
      await expect(half(page, "Top", top)).toHaveAttribute("aria-pressed", "true");
      await tabTo(page, half(page, "Bottom", right));
      await page.keyboard.press("Space");
      await expect(progress(page)).toHaveAccessibleName(isDone(done + 1));
      expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");
    }
    if (calm) await expect(familyIsHere(page)).toBeFocused();

    await page.goto(LINE_UP);
    await tabTo(page, button(page, "Play"));
    await page.keyboard.press("Enter");
    await expect(question(page)).toBeFocused();
    await pause(page);
    for (let done = 0, all = await rounds(); done < all; done++) {
      const row = await rowThere(page);
      for (const [i, card] of row.entries()) {
        await tabTo(page, plate(page, card));
        await page.keyboard.press("Enter");
        if (i < row.length - 1) await expect(onItsBack(page)).toHaveCount(i + 1);
        if (!calm) await page.waitForTimeout(300);
      }
      await expect(progress(page)).toHaveAccessibleName(isDone(done + 1));
      if (!calm) await page.waitForTimeout(3_200);
    }
    if (calm) await expect(platesAreBack(page)).toBeFocused();
  });

/** Half a second of silence: a real sound file, so the browser really plays it. */
function silentClip() {
  const samples = 4_000;
  const file = Buffer.alloc(44 + samples, 128);
  file.write("RIFF", 0);
  file.writeUInt32LE(36 + samples, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(8_000, 24);
  file.writeUInt32LE(8_000, 28);
  file.writeUInt16LE(1, 32);
  file.writeUInt16LE(8, 34);
  file.write("data", 36);
  file.writeUInt32LE(samples, 40);
  return file;
}
/** Everything the server is asked to say */
async function listenIn(page: Page) {
  const heard: string[] = [];
  await page.route("**/api/voice/**", (route) => {
    heard.push(new URL(route.request().url()).searchParams.get("text") ?? "");
    return route.fulfill({ contentType: "audio/wav", body: silentClip() });
  });
  return {
    expect: (texts: string[]) => expect.poll(() => heard).toEqual(texts),
    forget: () => (heard.length = 0),
  };
}

test("a child who can't read hears each half, and hearing isn't a move", async ({ page }) => {
  const voice = await listenIn(page);
  await start(page, ONE_MORE);
  await voice.expect(["Which two go together?"]);
  await page.waitForTimeout(800);
  const { top, wrong } = await pairThere(page);
  voice.forget();
  await button(page, `Hear "${wrong}"`).click();
  await voice.expect([wrong]);
  await expect(page.locator("[data-half][aria-pressed=true]")).toHaveCount(0);
  voice.forget();
  await half(page, "Top", top).click();
  await voice.expect([top]);
  voice.forget();
  await half(page, "Bottom", wrong).click();
  await expect(notQuite(page)).toBeVisible();
  // The reason of the half on top: it's the one that was asked about.
  const why = await page.locator("[aria-live] p").last().textContent();
  await voice.expect(["Not quite. Have another look.", why ?? ""]);
});

test("a child who can't read hears the row, the plates, and the stop question", async ({
  page,
}) => {
  const voice = await listenIn(page);
  await start(page, STEPS);
  const [ask, cards] = [(await question(page).textContent()) ?? "", await wordsIn(page, "Plates")];
  await voice.expect([ask, ...cards, "Which plate comes next?"]);
  await page.waitForTimeout(800);
  voice.forget();
  await button(page, `Hear "${cards[0] ?? ""}"`).click();
  await voice.expect([cards[0] ?? ""]);
  await expect(onItsBack(page)).toHaveCount(0);

  await plate(page, (await rowThere(page))[1] ?? "").click();
  await expect(notQuite(page)).toBeVisible();
  await page.waitForTimeout(1_200);
  voice.forget();
  await button(page, "Back").click();
  const stopping = [
    "Do you want to stop?",
    "Next time, you start again from the beginning.",
    "Keep playing",
    "Yes, stop",
  ];
  await expect(button(page, "Yes, stop")).toHaveAttribute("data-lit");
  // Both have to look like something to tap, also for a child who can't read them.
  const colourOf = (what: Locator) => what.evaluate((it) => getComputedStyle(it).backgroundColor);
  const paper = await colourOf(page.getByText("Back", { exact: true }));
  for (const answer of ["Keep playing", "Yes, stop"])
    expect(await colourOf(button(page, answer))).not.toBe(paper);
  await voice.expect(stopping);
  await expect(button(page, "Yes, stop")).not.toHaveAttribute("data-lit");
  voice.forget();
  await button(page, "Hear the question again").click();
  // It's lit for half a second only, so look at every moment.
  await page.waitForFunction(
    () => document.querySelector("[data-lit]")?.textContent === "Keep playing",
  );
  await button(page, "Keep playing").click();
  await page.waitForTimeout(1_000);
  await voice.expect(stopping.slice(0, 3));
});

/** From the smallest phone to a big screen, as the owner has */
const WIDTHS = [320, 390, 768, 1024, 1440, 2560];
const GAMES = [
  { type: "match", finish: familyIsHere, one: matchOne },
  { type: "order", finish: platesAreBack, one: orderOne },
] as const;
for (const { type, finish, one } of GAMES)
  for (const listen of ["", "&listen"])
    test(`${type}: the longest words fit at every width and text size${listen && ", with listening"}`, async ({
      page,
    }) => {
      test.setTimeout(360_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const looksRight = async () => {
        for (const percent of [200, 100]) {
          await setTextSize(page, percent);
          await expectNothingCutOff(page, WIDTHS);
        }
      };
      await start(page, `/try/?game=${type}-longest${listen}`);
      await looksRight();

      if (type === "match") {
        const { top, wrong } = await pairThere(page);
        await bringTogether(page, top, wrong);
      } else await plate(page, (await rowThere(page))[1] ?? "").click();
      await expect(notQuite(page)).toBeVisible();
      await looksRight();
      await button(page, "Back").click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      // The game is behind it, and covered on purpose.
      const game = page.locator("[inert]");
      await game.evaluate((it: HTMLElement) => (it.style.display = "none"));
      await looksRight();
      await game.evaluate((it: HTMLElement) => (it.style.display = ""));
      await button(page, "Keep playing").click();
      await pause(page);
      if (type === "order") {
        await putOn(page, (await rowThere(page))[0] ?? "");
        await looksRight();
        const [next = "", ...others] = (await rowThere(page)).filter(Boolean);
        for (const card of [next, ...others]) await putOn(page, card);
      }
      await untilDone(page, finish(page), one);
      await looksRight();
    });

for (const type of ["sort", ...GAMES.map((game) => game.type)])
  test(`${type}: with large text the words of real games stay whole`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const game of [`${type}-1&listen`, `${type}-3`, `${type}-3&listen`]) {
      await start(page, `/try/?game=${game}`);
      for (const percent of [200, 150, 100]) {
        await setTextSize(page, percent);
        await expectNothingCutOff(page, [...WIDTHS, 360, 375, 412]);
      }
    }
  });

/** What's left of real phones between the browser's own bars, also held sideways */
const PHONES = [
  [390, 664],
  [375, 553],
  [360, 560],
  [844, 390],
  [740, 360],
] as const;
/** The finger slides this far during a small child's tap. */
const SHAKE = { x: 9, y: 15 };
const nearby = async (what: Locator) => {
  const { x, y } = await middleOf(what);
  return { x: x + SHAKE.x, y: y + SHAKE.y };
};

test("a shaky tap is a tap in every game, and never drops anything", async ({ page, hasTouch }) => {
  test.setTimeout(180_000);
  const voice = await listenIn(page);
  for (const [width, height] of PHONES) {
    const where = `at ${String(width)} x ${String(height)}`;
    await page.setViewportSize({ width, height });
    await start(page, "/try/?game=sort-1&listen");
    await page.waitForTimeout(2_600);
    voice.forget();
    const egg = button(page, "Hear the egg");
    await drag(page, isTouch(hasTouch), egg, await nearby(egg));
    await voice.expect([(await question(page).textContent()) ?? ""]);
    await page.waitForTimeout(600);
    await expect(progress(page), where).toHaveAccessibleName(isDone(0));
    await expect(notQuite(page), where).toBeHidden();

    await start(page, ONE_MORE);
    await page.waitForTimeout(1_000);
    const { top, right } = await pairThere(page);
    const [mine, other] = [half(page, "Top", top), half(page, "Bottom", right)];
    await drag(page, isTouch(hasTouch), mine, await nearby(mine));
    await expect(mine, where).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(600);
    await expect(mine, where).toHaveAttribute("aria-pressed", "true");
    await drag(page, isTouch(hasTouch), other, await nearby(other));
    await expect(progress(page), where).toHaveAccessibleName(isDone(1));

    await start(page, STEPS);
    await page.waitForTimeout(1_000);
    const [first = ""] = await rowThere(page);
    await drag(page, isTouch(hasTouch), plate(page, first), await nearby(plate(page, first)));
    await expect(onItsBack(page), where).toHaveText([first]);
    await expect(notQuite(page), where).toBeHidden();
  }
});

test("everything that can be dropped somewhere has further to go than a shaky tap", async ({
  page,
}) => {
  test.setTimeout(120_000);
  /** The shortest way from the middle of one of these to the middle of one of those */
  const shortest = async (from: string, to: string) => {
    const middles = (what: string) =>
      page.locator(what).evaluateAll((all) =>
        all.map((it) => {
          const { x, y, width, height } = it.getBoundingClientRect();
          return { x: x + width / 2, y: y + height / 2 };
        }),
      );
    const [starts, ends] = [await middles(from), await middles(to)];
    expect(starts.length * ends.length).toBeGreaterThan(0);
    return Math.min(...starts.flatMap((a) => ends.map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  };
  const WAYS = [
    ["/try/?game=sort-1&listen", ".cursor-grab", "[data-bowl]"],
    ["/try/?game=sort-3", ".cursor-grab", "[data-bowl]"],
    [TWINS, "[data-half=top]", "[data-half=bottom]"],
    [ONE_MORE, "[data-half=top]", "[data-half=bottom]"],
    [LINE_UP, "[data-card]", "[data-slot]"],
    [STEPS, "[data-card]", "[data-slot]"],
  ] as const;
  for (const [width, height] of PHONES)
    for (const [address, from, to] of WAYS) {
      await page.setViewportSize({ width, height });
      await start(page, address);
      await page.waitForTimeout(900);
      const where = `${address} at ${String(width)} x ${String(height)}`;
      expect.soft(await shortest(from, to), where).toBeGreaterThan(48);
    }
});

for (const address of [TWINS, ONE_MORE, LINE_UP, STEPS])
  test(`on a phone everything is on the screen, and nothing jumps: ${address.slice(11)}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await listenIn(page);
    const pieces = page.locator("[data-half], [data-card], [data-back]");
    const places = () =>
      pieces.evaluateAll((all) =>
        all.map((it) => {
          const { x, y, width, height } = it.getBoundingClientRect();
          return [x, y, width, height].map(Math.round).join();
        }),
      );
    for (const [width, height] of PHONES) {
      await page.setViewportSize({ width, height });
      await start(page, address);
      await page.waitForTimeout(1_000);
      const where = `at ${String(width)} x ${String(height)}`;
      for (const piece of await pieces.all())
        await expect(piece, where).toBeInViewport({ ratio: 0.95 });
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
        where,
      ).toBeLessThanOrEqual(0);

      const before = await places();
      if (address.includes("match")) {
        const { top, wrong } = await pairThere(page);
        await bringTogether(page, top, wrong);
      } else await plate(page, (await rowThere(page))[1] ?? "").click();
      await expect(notQuite(page)).toBeVisible();
      await page.waitForTimeout(1_100);
      expect(await places(), where).toEqual(before);
      for (const piece of await pieces.all())
        await expect(piece, where).toBeInViewport({ ratio: 0.95 });
    }
  });

test("with less movement everything is simply there, and a double tap is one tap", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const moving = () =>
    page.evaluate(() => document.getAnimations().filter((it) => it.playState === "running").length);
  await start(page, TWINS);
  expect(await moving()).toBe(0);
  const { top, right } = await pairThere(page);
  await half(page, "Top", top).dblclick();
  await expect(half(page, "Top", top)).toHaveAttribute("aria-pressed", "true");
  await half(page, "Bottom", right).dblclick();
  await expect(progress(page)).toHaveAccessibleName(isDone(1), { timeout: 500 });
  await expect(page.locator("[data-half][aria-pressed=true]")).toHaveCount(0);
  await expect(notQuite(page)).toBeHidden();
  expect(await moving()).toBe(0);

  await start(page, LINE_UP);
  expect(await moving()).toBe(0);
  const row = await rowThere(page);
  for (const [i, card] of row.entries()) {
    await plate(page, card).dblclick();
    if (i < row.length - 1) await expect(onItsBack(page)).toHaveCount(i + 1, { timeout: 500 });
    await pause(page);
  }
  await expect(progress(page)).toHaveAccessibleName(isDone(1));
  await expect(onItsBack(page)).toHaveCount(0);
  await expect(notQuite(page)).toBeHidden();
  expect(await moving()).toBe(0);
});

test("in the first game too, a double tap on a nest never answers the next egg", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page, "/try/?game=sort-3");
  const text = await question(page).textContent();
  const nest = String(Math.round(Number(text) / 10) * 10);
  await page.getByRole("list", { name: "Nests" }).getByRole("button", { name: nest }).dblclick();
  await pause(page);
  await expect(progress(page)).toHaveAccessibleName(isDone(1));
  await expect(notQuite(page)).toBeHidden();
});
