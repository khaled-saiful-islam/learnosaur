import { expect, test, type Page } from "@playwright/test";
import { AINA, DANISH, enterAs, newEmail, pause, type Child, typeIn } from "./family";
import { expectNothingCutOff } from "./looks";

/** The two journeys a family makes, from start to finish. Details are tested in the other files. */

const PASSWORD = "dino-eggs-42";
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const says = (page: Page, text: string) =>
  expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();

async function signUp(page: Page) {
  const email = newEmail();
  await page.goto("/");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(heading(page, "Create your account")).toBeVisible();
  await typeIn(page.getByLabel("Your email"), email);
  await typeIn(page.getByLabel("Choose a password"), PASSWORD);
  await page.getByRole("checkbox").check();
  await press(page, "Create account");
  await expect(heading(page, "Tell us about your child")).toBeVisible();
  return email;
}
async function addChild(page: Page, { nickname, pin }: Child, dinosaur: string, year: string) {
  await typeIn(page.getByLabel("Nickname"), nickname);
  await page.getByRole("radio", { name: dinosaur }).check();
  await page.getByRole("radio", { name: year, exact: true }).check();
  await typeIn(page.getByLabel("PIN"), pin);
  await press(page, "Save");
  await says(page, `${nickname}'s nest is ready.`);
}

test("a parent sets up the family, changes it and signs out", async ({ page }) => {
  const email = await signUp(page);
  await addChild(page, AINA, "Triceratops", "3");
  await press(page, "Add a child");
  await addChild(page, DANISH, "T. rex", "5");
  await expect(page.getByRole("button", { name: "Add a child" })).toHaveCount(0);
  await expectNothingCutOff(page);

  await page.getByRole("button", { name: /Aina/ }).click();
  await press(page, "Change details");
  await page.getByRole("radio", { name: "4", exact: true }).check();
  await press(page, "Save");
  await says(page, "Saved.");
  await expect(page.getByRole("button", { name: /Aina.*Year 4/ })).toBeVisible();

  await press(page, "New PIN");
  await typeIn(page.getByLabel("New PIN"), "2580");
  await press(page, "Save");
  await says(page, "Aina has a new PIN.");

  await page.getByRole("button", { name: /Danish/ }).click();
  await press(page, "Delete");
  await pause(page);
  await press(page, "Delete Danish");
  await says(page, "Danish's nest is deleted.");

  await press(page, "Forget this device");
  await expect(heading(page, "Sign in")).toBeVisible();
  await expect(page.getByText("Aina")).toHaveCount(0);
  await page.goto("/play");
  await expect(heading(page, "Ask your parent to sign in")).toBeVisible();

  await page.goto("/sign-in");
  await typeIn(page.getByLabel("Your email"), email);
  await typeIn(page.getByLabel("Your password"), PASSWORD);
  await press(page, "Sign in");
  await press(page, "Children's area");
  await enterAs(page, { ...AINA, pin: "2580" });
  await expect(heading(page, "Hi Aina!")).toBeVisible();
});

test("a child enters, can't reach the parent area, and loses the internet", async ({
  page,
  context,
}) => {
  await signUp(page);
  await addChild(page, AINA, "Triceratops", "3");
  await press(page, "Children's area");
  await enterAs(page, AINA);
  await expect(page.getByText("No games yet. Your parent can make one for you.")).toBeVisible();
  await expectNothingCutOff(page);

  await page.goBack();
  await expect(heading(page, "Welcome back")).toBeVisible();
  await expect(page.getByText("Aina")).toHaveCount(0);
  await typeIn(page.getByLabel("Your password"), "let me in");
  await press(page, "Open");
  await expect(page.getByRole("alert")).toHaveText("That password isn't right.");
  expect((await page.request.get("/api/children")).status()).toBe(403);

  await page.goto("/play");
  await expect(heading(page, "Hi Aina!")).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await expect(heading(page, "We can't find the internet")).toBeVisible();
  await context.setOffline(false);
  await expect(heading(page, "Hi Aina!")).toBeVisible({ timeout: 10_000 });
});
