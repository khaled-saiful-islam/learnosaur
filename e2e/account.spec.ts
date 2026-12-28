import { expect, test, type Page } from "@playwright/test";
import { newEmail, newParent, pause, typeIn } from "./family";
import { expectDarkWordsInTheSky, expectNothingCutOff, SCREENS, setTextSize } from "./looks";

async function signIn(page: Page, email: string, password: string) {
  await typeIn(page.getByLabel("Your email"), email);
  await typeIn(page.getByLabel("Your password"), password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a parent creates an account, signs out and signs in again", async ({ page }) => {
  const { email, password } = await newParent(page);
  await page.reload();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();

  await pause(page); // It's where "Sign out" was, so a quick second tap doesn't count.
  await page.getByRole("link", { name: "For parents" }).click();
  await signIn(page, email, "wrong-one!");
  await expect(page.getByRole("alert")).toHaveText("That email and password don't match.");
  await signIn(page, email.toUpperCase(), password);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("an email that already has an account is told to sign in", async ({ page }) => {
  const { email, password } = await newParent(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/sign-up");
  await typeIn(page.getByLabel("Your email"), email);
  await typeIn(page.getByLabel("Choose a password"), password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert")).toContainText("Sign in instead");
  await expect(page.getByLabel("Your email")).toHaveValue(email);
});

test("tapping the words beside the tick box ticks it, once", async ({ page }) => {
  await page.goto("/sign-up");
  const words = page.getByText("I'm their parent or guardian");
  await words.click();
  await expect(page.getByRole("checkbox")).toBeChecked();
  await words.click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
});

test("creating an account works with the keyboard alone", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Your email").focus();
  await page.keyboard.type(newEmail());
  await page.keyboard.press("Tab");
  await page.keyboard.type("dino-eggs-42");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("nothing is cut off, with or without messages", async ({ page }) => {
  for (const [path, button] of [
    ["/sign-up", "Create account"],
    ["/sign-in", "Sign in"],
  ] as const) {
    await page.goto(path);
    await expectNothingCutOff(page);
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByText("Type your email")).toBeVisible();
    await expectNothingCutOff(page);
  }
});

const textSizes = (page: Page) =>
  page
    .locator("h1, p, label, input, main a, button, header [role=img]")
    .evaluateAll((all) => all.map((element) => parseFloat(getComputedStyle(element).fontSize)));

test("larger text gets bigger, still fits and stays readable", async ({ page }) => {
  for (const path of ["/sign-up", "/sign-in"]) {
    await page.goto(path);
    await page.getByRole("heading", { level: 1 }).waitFor();
    const usual = await textSizes(page);
    await setTextSize(page, 200);
    for (const [i, size] of (await textSizes(page)).entries())
      expect(size).toBeGreaterThan(usual[i] ?? 0);
    await expectNothingCutOff(page);
    await expectDarkWordsInTheSky(page, [...SCREENS, [1280, 900], [1920, 900]]);
  }
});

test("the form starts on the first screen, without scrolling", async ({ page }) => {
  for (const path of ["/sign-up", "/sign-in"])
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1024, 768],
      [1366, 768],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      const where = `${path} at ${String(width)} x ${String(height)}`;
      await expect.soft(page.getByLabel("Your email"), where).toBeInViewport({ ratio: 1 });
    }
});

test("fonts come from our own server, and nothing else is contacted", async ({ page, baseURL }) => {
  const others: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(baseURL ?? "") && !request.url().startsWith("data:"))
      others.push(request.url());
  });
  await page.goto("/sign-up");
  for (const font of ["20px 'Bagel Fat One'", "17px Andika", "700 17px Andika"]) {
    const loaded = () => page.evaluate(async (it) => (await document.fonts.load(it)).length, font);
    await expect.poll(loaded, font).toBeGreaterThan(0);
  }
  expect(others).toEqual([]);
});
