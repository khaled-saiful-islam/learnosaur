import { expect, test, type Locator, type Page } from "@playwright/test";
import { pause } from "./family";
import { expectNothingCutOff, setTextSize } from "./looks";

/** Every game can be tried at /try/, on the development server only. */
const ROUNDING = "/try/?game=sort-3";
const LITTLE_BIG = "/try/?game=sort-1&listen";
const LONGEST = "/try/?game=sort-longest";

const question = (page: Page) => page.getByRole("heading", { level: 2 });
const nest = (page: Page, name: string) =>
  page.getByRole("list", { name: "Nests" }).getByRole("button", { name, exact: true });
const egg = (page: Page) => page.locator(".cursor-grab");
const progress = (page: Page) => page.getByRole("img", { name: / done$/ });
/** "3 of 12 done" */
const isDone = (count: number) => new RegExp(`^${String(count)} of \\d+ done$`);
const finish = (page: Page) => page.getByRole("heading", { name: "Every egg is home!" });
const roundedTo = (text: string | null) => String(Math.round(Number(text) / 10) * 10);

async function start(page: Page, address: string) {
  await page.goto(address);
  await page.getByRole("button", { name: "Play" }).click();
  await expect(question(page)).toBeVisible();
  // A tap that comes with a new question was meant for something else.
  await pause(page);
}

/** Put this egg in its nest, and wait for the next one, or for the stars. */
async function sortOne(page: Page, move: "click" | "Enter" = "click") {
  const text = await question(page).textContent();
  const home = nest(page, roundedTo(text));
  if (move === "click") await home.click();
  else await home.press("Enter");
  await expect(question(page)).not.toHaveText(text ?? "");
  // The head is still on its way up with the next egg.
  await pause(page);
}

async function sortAll(page: Page, move?: "click" | "Enter") {
  while (!(await finish(page).isVisible())) await sortOne(page, move);
}

test("a child sorts every egg, sees why a move is wrong, gets stars and plays again", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await start(page, ROUNDING);
  const words = await progress(page).getAttribute("aria-label");
  const total = Number(/of (\d+)/.exec(words ?? "")?.[1]);
  const first = await question(page).textContent();
  await nest(page, roundedTo(first) === "30" ? "40" : "30").click();
  await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
  await expect(question(page)).toHaveText(first ?? "");
  await expect(progress(page)).toHaveAccessibleName(isDone(0));
  await page.waitForTimeout(1_000);

  await sortAll(page);
  await expect(progress(page)).toHaveAccessibleName(isDone(total));
  const right = `${String(total - 1)} of ${String(total)} right first time`;
  await expect(page.getByText(right)).toBeVisible();
  await page.getByText("The result that would be sent").click();
  const tries = JSON.parse((await page.getByTestId("result").textContent()) ?? "") as object;
  const counts = Object.values(tries) as number[];
  expect(counts).toHaveLength(total);
  expect(counts.filter((count) => count !== 1)).toEqual([2]);

  await page.getByRole("button", { name: "Play again" }).click();
  await expect(progress(page)).toHaveAccessibleName(isDone(0));
  await expect(question(page)).toHaveText(/^\d+$/);
});

type Point = { x: number; y: number };
async function middleOf(what: Locator): Promise<Point> {
  const box = await what.boundingBox();
  if (!box) throw new Error("It isn't on the page");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** With a finger on a phone, and with the mouse on a computer */
async function dragEgg(page: Page, isPhone: boolean, to: Point) {
  const from = await middleOf(egg(page));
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

test("an egg can be dragged to its nest, and letting go in the sky loses nothing", async ({
  page,
  hasTouch,
}) => {
  // Low enough to scroll. A drag must move the egg, never the page.
  if (hasTouch) await page.setViewportSize({ width: 390, height: 480 });
  await start(page, ROUNDING);
  await page.waitForTimeout(800);
  const text = await question(page).textContent();
  const { x, y } = await middleOf(egg(page));
  await dragEgg(page, hasTouch, { x: x - 60, y: y - 50 });
  await page.waitForTimeout(800);
  await expect(progress(page)).toHaveAccessibleName(isDone(0));
  await expect(page.getByText("Not quite.")).toBeHidden();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await dragEgg(page, hasTouch, await middleOf(nest(page, roundedTo(text))));
  await expect(progress(page)).toHaveAccessibleName(isDone(1));
  await expect(question(page)).not.toHaveText(text ?? "");
});

test("the whole game can be played with the keyboard alone", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(ROUNDING);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  // A screen reader starts with the name of the game, and Play is next.
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button("Play")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(question(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(nest(page, "30")).toBeFocused();

  await sortOne(page, "Enter");
  await button("Back").press("Enter");
  await expect(button("Keep playing")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button("Back")).toBeFocused();
  await sortAll(page, "Enter");
  await expect(finish(page)).toBeFocused();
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

test("a child who can't read hears the egg, the question and each nest", async ({ page }) => {
  let heard: (string | null)[] = [];
  await page.route("**/api/voice/**", (route) => {
    heard.push(new URL(route.request().url()).searchParams.get("text"));
    return route.fulfill({ contentType: "audio/wav", body: silentClip() });
  });
  await start(page, LITTLE_BIG);
  const number = await question(page).textContent();
  const all = [number, "Which nest does it go in?", "Less than 10", "10 or more"];
  await expect.poll(() => heard).toEqual(all);
  await page.waitForTimeout(800);

  heard = [];
  await page.getByRole("button", { name: 'Hear "10 or more"' }).click();
  await expect.poll(() => heard).toEqual(["10 or more"]);
  await page.getByRole("button", { name: "Hear the egg" }).click();
  await expect.poll(() => heard).toEqual(["10 or more", number]);
  await expect(progress(page)).toHaveAccessibleName(isDone(0));
  await expect(page.getByText("We can't read aloud just now.")).toBeHidden();

  heard = [];
  await nest(page, Number(number) < 10 ? "10 or more" : "Less than 10").click();
  await expect.poll(() => heard.length).toBe(2);
  expect(heard[0]).toBe("Not quite. Have another look.");
});

test("with no voice at all the screen says so, and the game goes on", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
  });
  await page.route("**/api/voice/**", (route) => route.fulfill({ status: 503 }));
  await start(page, LITTLE_BIG);
  await expect(page.getByText("We can't read aloud just now.")).toBeVisible();
  const number = Number(await question(page).textContent());
  await nest(page, number < 10 ? "Less than 10" : "10 or more").click();
  await expect(progress(page)).toHaveAccessibleName(isDone(1));
});

for (const listen of ["", "&listen"])
  test(`the longest words fit at every width and text size${listen && ", with listening"}`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const looksRight = async () => {
      for (const percent of [200, 100]) {
        await setTextSize(page, percent);
        await expectNothingCutOff(page);
      }
    };
    await page.goto(LONGEST + listen);
    await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
    await looksRight();
    await page.getByRole("button", { name: "Play" }).click();
    await expect(question(page)).toBeVisible();
    await looksRight();

    // Nearly every egg belongs in the third nest. The others are wrong moves on the way.
    const nests = page.getByRole("list", { name: "Nests" }).locator("[data-bowl]");
    await expect(nests).toHaveCount(4);
    let sawWhy = false;
    let before = "";
    let tried = 0;
    for (let move = 0; !(await finish(page).isVisible()); move++) {
      expect(move, "it should be over by now").toBeLessThan(100);
      const now = (await question(page).textContent()) ?? "";
      const isNew = now !== before;
      before = now;
      tried = isNew ? 0 : tried + 1;
      await nests.nth([2, 0, 1, 3][tried % 4] ?? 0).click();
      await pause(page);
      if (sawWhy || !(await page.getByText("Not quite.").isVisible())) continue;
      sawWhy = true;
      await looksRight();
      await page.getByRole("button", { name: "Back", exact: true }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await page.getByRole("button", { name: "Keep playing" }).click();
    }
    expect(sawWhy).toBe(true);
    await looksRight();
    await expectProgressToShow(page);
  });

/** All 24 small eggs fit across a phone, and none is a speck. */
async function expectProgressToShow(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  const eggs = await progress(page).locator("svg").all();
  expect(eggs).toHaveLength(24);
  for (const small of eggs) {
    const box = await small.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(14);
    expect(box?.x).toBeGreaterThanOrEqual(8);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(382);
  }
}

/** What's left of real phones between the browser's own bars, also held sideways */
const PHONES = [
  [390, 664],
  [375, 553],
  [360, 560],
  [844, 390],
  [740, 360],
] as const;
test("on a phone the egg and every nest are on the screen without scrolling", async ({ page }) => {
  for (const address of [ROUNDING, LITTLE_BIG])
    for (const [width, height] of PHONES) {
      await page.setViewportSize({ width, height });
      await start(page, address);
      await page.waitForTimeout(600);
      const where = `${address} at ${String(width)} x ${String(height)}`;
      await expect(egg(page), where).toBeInViewport({ ratio: 0.9 });
      for (const bowl of await page.locator("[data-bowl]").all())
        await expect(bowl, where).toBeInViewport({ ratio: 0.95 });
    }
});

test("with less movement everything is simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page, ROUNDING);
  const moving = () =>
    page.evaluate(() => document.getAnimations().filter((it) => it.playState === "running").length);
  expect(await moving()).toBe(0);
  const text = await question(page).textContent();
  await nest(page, roundedTo(text)).click();
  await expect(question(page)).not.toHaveText(text ?? "", { timeout: 500 });
  expect(await moving()).toBe(0);
});
