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

export type Child = { nickname: string; avatar: string; year: number; pin: string };
export const AINA: Child = { nickname: "Aina", avatar: "trike", year: 3, pin: "1234" };
export const DANISH: Child = { ...AINA, nickname: "Danish", avatar: "rex", year: 5 };

/** Create a family, add its children through the API, and open the children's area. */
export async function openChildrensArea(page: Page, children = [AINA, DANISH]) {
  const parent = await newParent(page);
  for (const child of children) {
    const data = { ...child, curriculum: "cambridge-primary" };
    expect((await page.request.post("/api/children", { data })).status()).toBe(201);
  }
  await page.reload();
  await page.getByRole("button", { name: "Children's area" }).click();
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
  return parent;
}

/** Choose a child and tap their PIN. */
export async function enterAs(page: Page, { nickname, pin }: Child) {
  await page.getByRole("button", { name: nickname, exact: true }).click();
  await tap(page, pin);
}

export async function tap(page: Page, pin: string) {
  for (const digit of pin) await page.getByRole("button", { name: digit, exact: true }).click();
}

/**
 * Take a moment, as a person does. The app holds back a second tap in the same place within half a
 * second, because it's probably a double tap.
 */
export const pause = (page: Page) => page.waitForTimeout(550);
