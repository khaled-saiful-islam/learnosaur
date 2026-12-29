import { expect, type Locator, type Page } from "@playwright/test";

const PASSWORD = "dino-eggs-42";
export const newEmail = () => `mum-${crypto.randomUUID()}@mail.com`;

/**
 * Type in a page that has just opened. In development, React's strict mode moves the focus to the
 * heading a second time, and what's typed at that moment goes nowhere. It isn't so when built.
 */
export async function typeIn(field: Locator, text: string) {
  await expect(async () => {
    await field.fill(text);
    await expect(field).toHaveValue(text, { timeout: 250 });
  }).toPass({ timeout: 5_000 });
}

/** Create an account on the screen, and end up in the parent area. */
export async function newParent(page: Page, email = newEmail()) {
  await page.goto("/sign-up");
  await typeIn(page.getByLabel("Your email"), email);
  await typeIn(page.getByLabel("Choose a password"), PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  return { email, password: PASSWORD };
}

export type Child = { nickname: string; avatar: string; year: number; pin: string };
export const AINA: Child = { nickname: "Aina", avatar: "trike", year: 3, pin: "1234" };
export const DANISH: Child = { nickname: "Danish", avatar: "rex", year: 5, pin: "5678" };

/** Add children through the API. Says each one's ID, in the same order. */
export async function addChildren(page: Page, children: Child[]) {
  const ids: string[] = [];
  for (const child of children) {
    const data = { ...child, curriculum: "cambridge-primary" };
    const reply = await page.request.post("/api/children", { data });
    expect(reply.status()).toBe(201);
    ids.push(((await reply.json()) as { id: string }).id);
  }
  return ids;
}

/** Create a family, add its children through the API, and open the children's area. */
export async function openChildrensArea(page: Page, children = [AINA, DANISH]) {
  const parent = await newParent(page);
  await addChildren(page, children);
  await page.reload();
  await page.getByRole("button", { name: "Children's area" }).click();
  await expect(typeYourPin(page)).toBeVisible();
  return parent;
}

/** Where children come in. It says nothing about who lives here. */
export const typeYourPin = (page: Page) => page.getByRole("heading", { name: "Type your PIN" });

/**
 * Tap a child's PIN. That says who they are. An egg can lie where the last key of the PIN was, and
 * too soon it would be a double tap.
 */
export async function enterAs(page: Page, { pin }: Child) {
  await tap(page, pin);
  await pause(page);
}

export async function tap(page: Page, pin: string) {
  for (const digit of pin) await page.getByRole("button", { name: digit, exact: true }).click();
}

/**
 * Take a moment, as a person does. The app holds back a second tap in the same place within half a
 * second, because it's probably a double tap.
 */
export const pause = (page: Page) => page.waitForTimeout(550);
