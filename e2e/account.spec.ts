import { expect, test, type Page } from "@playwright/test";
import { expectNothingCutOff } from "./looks";

const PASSWORD = "dino-eggs-42";
const newEmail = () => `mum-${crypto.randomUUID()}@mail.com`;

async function createAccount(page: Page, email: string) {
  await page.goto("/");
  await page.getByLabel("Your email").fill(email);
  await page.getByLabel("Choose a password").fill(PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Your email").fill(email);
  await page.getByLabel("Your password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a parent creates an account, signs out and signs in again", async ({ page }) => {
  const email = newEmail();
  await createAccount(page, email);
  await page.reload();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();

  await signIn(page, email, "wrong-one!");
  await expect(page.getByRole("alert")).toHaveText("That email and password don't match.");
  await signIn(page, email.toUpperCase(), PASSWORD);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("an email that already has an account is told to sign in", async ({ page }) => {
  const email = newEmail();
  await createAccount(page, email);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/sign-up");
  await page.getByLabel("Your email").fill(email);
  await page.getByLabel("Choose a password").fill(PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert")).toContainText("Sign in instead");
  await expect(page.getByLabel("Your email")).toHaveValue(email);
});

test("creating an account works with the keyboard alone", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Your email").focus();
  await page.keyboard.type(newEmail());
  await page.keyboard.press("Tab");
  await page.keyboard.type(PASSWORD);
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

/** What a browser does when someone chooses a bigger text size. */
const setTextSize = (page: Page, percent: number) =>
  page.evaluate((size) => {
    document.documentElement.style.fontSize = `${String(size)}%`;
  }, percent);

const textSizes = (page: Page) =>
  page
    .locator("h1, p, label, input, main a, button, header [role=img]")
    .evaluateAll((all) => all.map((element) => parseFloat(getComputedStyle(element).fontSize)));

/** Dark words are only readable in the sky, not on the dark hill below it. */
const wordsOnTheHill = (page: Page) =>
  page.locator("h1, h1 + p").evaluateAll(
    (all) =>
      all.flatMap((element) => {
        const text = document.createRange();
        text.selectNodeContents(element);
        return [...text.getClientRects()].filter(({ left, right, bottom }) =>
          [left + 1, (left + right) / 2, right - 1].some((x) =>
            document
              .elementsFromPoint(x, bottom - 4)
              .some((under) => under.getAttribute("fill") === "var(--color-hill)"),
          ),
        );
      }).length,
  );

test("larger text gets bigger, still fits and stays readable", async ({ page }) => {
  for (const path of ["/sign-up", "/sign-in"]) {
    await page.goto(path);
    await page.getByRole("heading", { level: 1 }).waitFor();
    const usual = await textSizes(page);
    await setTextSize(page, 200);
    for (const [i, size] of (await textSizes(page)).entries())
      expect(size).toBeGreaterThan(usual[i] ?? 0);
    await expectNothingCutOff(page);
    for (const width of [390, 768, 1024, 1280, 1440, 1920])
      for (const percent of [100, 125, 150, 200]) {
        await page.setViewportSize({ width, height: 900 });
        await setTextSize(page, percent);
        const where = `${path} at ${String(width)} px, text ${String(percent)}%`;
        expect.soft(await wordsOnTheHill(page), where).toBe(0);
      }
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
