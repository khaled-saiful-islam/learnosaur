import { expect, test, type Page } from "@playwright/test";
import {
  AINA,
  DANISH,
  enterAs,
  openChildrensArea,
  pause,
  tap,
  typeIn,
  typeYourPin,
} from "./family";
import { expectDarkWordsInTheSky, expectNothingCutOff, SCREENS, setTextSize } from "./looks";

const LONGEST = { ...AINA, nickname: "Muhammad Danish Hakimi bin Azl", avatar: "bronto" };
/** As wide as 30 letters can be, with no space to break at */
const WIDEST = { ...DANISH, nickname: "W".repeat(30), avatar: "ptero" };

const hello = (page: Page, name: string) => page.getByRole("heading", { name: `Hi ${name}!` });
const games = (page: Page) => page.getByText("No games yet.");
const password = (page: Page) => page.getByLabel("Your password");

test("each child's own PIN opens their own dashboard", async ({ page }) => {
  await openChildrensArea(page);
  for (const child of [AINA, DANISH]) {
    await enterAs(page, child);
    await expect(games(page)).toBeVisible();
    await expect(hello(page, child.nickname)).toBeVisible();
    await page.getByRole("button", { name: "Change player" }).click();
    await expect(typeYourPin(page)).toBeVisible();
    await expect(page.getByText(child.nickname)).toHaveCount(0);
  }
});

test("two children with the same PIN say who they are", async ({ page }) => {
  await openChildrensArea(page, [
    { ...LONGEST, pin: AINA.pin },
    { ...WIDEST, pin: AINA.pin },
  ]);
  await tap(page, AINA.pin);
  await expect(page.getByRole("heading", { name: "Who are you?" })).toBeVisible();
  for (const percent of [200, 100]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
  }
  await page.getByRole("button", { name: WIDEST.nickname }).click();
  await expect(hello(page, WIDEST.nickname)).toBeVisible();
});

test("a child needs the parent's password to leave, whichever way they try", async ({ page }) => {
  const parent = await openChildrensArea(page);
  await enterAs(page, AINA);
  await expect(games(page)).toBeVisible();
  await page.goBack();
  await expect(password(page)).toBeVisible();
  await page.goto("/parent");
  await expect(password(page)).toBeVisible();
  await page.goto("/play");
  await page.getByRole("link", { name: "For parents" }).click();
  await typeIn(password(page), "wrong-one!");
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.getByRole("alert")).toHaveText("That password isn't right.");
  expect((await page.request.get("/api/children")).status()).toBe(403);

  await typeIn(password(page), parent.password);
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("5 wrong PINs start a countdown, even for the right one", async ({ page }) => {
  await openChildrensArea(page);
  for (let tries = 1; tries <= 4; tries++) {
    await tap(page, "0000");
    await expect(page.getByRole("status", { name: "PIN" })).toHaveText("0 of 4");
    await expect(page.getByRole("alert")).toHaveText("Not quite. Try again.");
  }
  await tap(page, "0000");
  await expect(page.getByRole("alert")).toHaveText(/^Too many tries. Wait \d\d seconds.$/);
  await expectNothingCutOff(page);
  // Nor for the other child: nobody has said who they are.
  await page.reload();
  await enterAs(page, DANISH);
  await expect(page.getByRole("alert")).toHaveText(/^Too many tries. Wait \d\d seconds.$/);
  await expect(games(page)).toHaveCount(0);
});

test("a device remembers the family, until the parent forgets the device", async ({
  page,
  browser,
}) => {
  const parent = await openChildrensArea(page);
  const reopened = await browser.newContext({ storageState: await page.context().storageState() });
  const later = await reopened.newPage();
  await later.goto("/");
  await expect(typeYourPin(later)).toBeVisible();
  await enterAs(later, AINA);
  await expect(hello(later, "Aina")).toBeVisible();
  await later.goto("/parent");
  await typeIn(later.getByLabel("Your password"), parent.password);
  await later.getByRole("button", { name: "Open" }).click();
  await later.getByRole("button", { name: "Forget this device" }).click();
  await expect(later.getByRole("heading", { name: "Sign in" })).toBeVisible();
  for (const path of ["/", "/play", "/parent"]) {
    await later.goto(path);
    await expect(later.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(later.getByText("Aina")).toHaveCount(0);
  }
  await later.goto("/play");
  await expect(later.getByRole("heading", { name: "Ask your parent to sign in" })).toBeVisible();
  await expectNothingCutOff(later);
  await reopened.close();
});

test("nothing is cut off in the children's area, with the longest names", async ({ page }) => {
  await openChildrensArea(page, [LONGEST, WIDEST]);
  for (const child of [LONGEST, WIDEST]) {
    await expectNothingCutOff(page);
    await tap(page, "0000");
    await expect(page.getByRole("alert")).toBeVisible();
    await expectNothingCutOff(page);
    await tap(page, child.pin);
    await expect(games(page)).toBeVisible();
    await expectNothingCutOff(page);
    await page.getByRole("link", { name: "For parents" }).click();
    await expect(password(page)).toBeVisible();
    await expectNothingCutOff(page);
    await pause(page);
    await page.getByRole("link", { name: "Children" }).click();
    await pause(page);
    await page.getByRole("button", { name: "Change player" }).click();
  }
});

test("larger text still fits in the children's area", async ({ page }) => {
  await openChildrensArea(page);
  await setTextSize(page, 200);
  await expectNothingCutOff(page);
  await tap(page, DANISH.pin);
  await expect(games(page)).toBeVisible();
  await expectNothingCutOff(page);
});

for (const child of [AINA, LONGEST, WIDEST])
  test(`words stay in the sky, with the name ${child.nickname}`, async ({ page }) => {
    await page.goto("/play");
    await expect(page.getByRole("heading", { name: "Ask your parent to sign in" })).toBeVisible();
    await expectDarkWordsInTheSky(page);
    await openChildrensArea(page, [child]);
    await expectDarkWordsInTheSky(page);
    await tap(page, child.pin);
    await expect(games(page)).toBeVisible();
    await expectDarkWordsInTheSky(page);
    await page.getByRole("link", { name: "For parents" }).click();
    await expect(password(page)).toBeVisible();
    await expectDarkWordsInTheSky(page);
  });

test("the PIN pad has big keys, all on the first screen", async ({ page }) => {
  await openChildrensArea(page);
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    const where = `at ${String(width)} x ${String(height)}`;
    for (const name of ["1", "0", "Rub out"]) {
      const key = page.getByRole("button", { name, exact: true });
      await expect.soft(key, `${name} ${where}`).toBeInViewport({ ratio: 1 });
      const box = await key.boundingBox();
      expect.soft(Math.min(box?.width ?? 0, box?.height ?? 0), where).toBeGreaterThanOrEqual(56);
    }
  }
});

test("the children's area has no way out of the app", async ({ page, baseURL }) => {
  const others: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(baseURL ?? "") && !url.startsWith("data:")) others.push(url);
  });
  const links = () =>
    page.locator("a").evaluateAll((all) => all.map((link) => link.getAttribute("href")));
  await openChildrensArea(page);
  expect(await links()).toEqual(["/sign-in", "/play"]);
  await enterAs(page, AINA);
  await expect(games(page)).toBeVisible();
  expect(await links()).toEqual(["/parent"]);
  expect(others).toEqual([]);
});
