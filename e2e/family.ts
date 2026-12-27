import { expect, type Page } from "@playwright/test";

const PASSWORD = "dino-eggs-42";
export const newEmail = () => `mum-${crypto.randomUUID()}@mail.com`;

/** Create an account on the screen, and end up in the parent area. */
export async function newParent(page: Page, email = newEmail()) {
  await page.goto("/sign-up");
  await page.getByLabel("Your email").fill(email);
  await page.getByLabel("Choose a password").fill(PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  return { email, password: PASSWORD };
}
