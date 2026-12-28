import { expect, test, type Page } from "@playwright/test";
import { AINA, DANISH, enterAs, openChildrensArea, tap, typeIn } from "./family";
import { expectNothingCutOff } from "./looks";

const whosPlaying = (page: Page) => page.getByRole("heading", { name: "Who's playing?" });
const hello = (page: Page, name: string) => page.getByRole("heading", { name: `Hi ${name}!` });
const games = (page: Page) => page.getByText("No games yet.");
const password = (page: Page) => page.getByLabel("Your password");
const eggs = (page: Page) => page.getByRole("status", { name: "PIN" });

/** What a browser says when someone comes back to a tab. */
const comeBackTo = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));

/** The parent opens their own area in a second tab of the same browser. */
async function parentInAnotherTab(page: Page, parent: { password: string }) {
  const other = await page.context().newPage();
  await other.goto("/parent");
  await typeIn(password(other), parent.password);
  await other.getByRole("button", { name: "Open" }).click();
  await expect(other.getByRole("button", { name: "Sign out" })).toBeVisible();
  return other;
}

test("forgetting the device in another tab closes the PIN pad here", async ({ page }) => {
  const parent = await openChildrensArea(page);
  await page.getByRole("button", { name: "Aina" }).click();
  const other = await parentInAnotherTab(page, parent);
  expect((await other.request.delete("/api/device")).status()).toBe(204);
  // Without coming back to this tab first: the server refuses, and the page closes.
  await tap(page, AINA.pin);
  await expect(page.getByRole("heading", { name: "Ask your parent to sign in" })).toBeVisible();
  await expect(page.getByText("Aina")).toHaveCount(0);
});

test("a child deleted in another tab can't get in, and their nest goes", async ({ page }) => {
  const parent = await openChildrensArea(page);
  await page.getByRole("button", { name: "Aina" }).click();
  const other = await parentInAnotherTab(page, parent);
  const [aina] = (await (await other.request.get("/api/children")).json()) as { id: string }[];
  expect((await other.request.delete(`/api/children/${aina?.id ?? ""}`)).status()).toBe(204);
  expect((await other.request.post("/api/auth/sign-out")).status()).toBe(204);
  await tap(page, AINA.pin);
  await expect(page.getByRole("alert")).toHaveText("We can't find that child.");
  await comeBackTo(page);
  await expect(whosPlaying(page)).toBeVisible();
  await expect(page.getByText("Aina")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Danish" })).toBeVisible();
});

test("a new PIN from another tab sends out the child who was inside", async ({ page }) => {
  const parent = await openChildrensArea(page);
  await enterAs(page, AINA);
  await expect(games(page)).toBeVisible();
  const other = await parentInAnotherTab(page, parent);
  const [aina] = (await (await other.request.get("/api/children")).json()) as { id: string }[];
  const changed = await other.request.put(`/api/children/${aina?.id ?? ""}/pin`, {
    data: { pin: "9876" },
  });
  expect(changed.status()).toBe(204);
  expect((await other.request.post("/api/auth/sign-out")).status()).toBe(204);
  await comeBackTo(page);
  await expect(whosPlaying(page)).toBeVisible();
  await enterAs(page, AINA);
  await expect(page.getByRole("alert")).toHaveText("Not quite. Try again.");
  await tap(page, "9876");
  await expect(games(page)).toBeVisible();
});

test("the child's page closes when the parent opens their area in another tab", async ({
  page,
}) => {
  const parent = await openChildrensArea(page);
  await enterAs(page, AINA);
  await expect(games(page)).toBeVisible();
  await parentInAnotherTab(page, parent);
  await comeBackTo(page);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await expect(hello(page, "Aina")).toHaveCount(0);
});

test("the other child coming in through another tab shows their dashboard here", async ({
  page,
}) => {
  await openChildrensArea(page);
  await enterAs(page, AINA);
  await expect(games(page)).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/play");
  await other.getByRole("button", { name: "Change player" }).click();
  await enterAs(other, DANISH);
  await expect(games(other)).toBeVisible();
  await comeBackTo(page);
  await expect(hello(page, "Danish")).toBeVisible();
  await expect(page.getByText("Aina")).toHaveCount(0);
});

test("Back and Forward never open anything new", async ({ page }) => {
  await openChildrensArea(page);
  await enterAs(page, AINA);
  await expect(games(page)).toBeVisible();
  await page.goBack();
  await expect(password(page)).toBeVisible();
  await page.goForward();
  await expect(games(page)).toBeVisible();
  await page.getByRole("link", { name: "For parents" }).click();
  await expect(password(page)).toBeVisible();
  await page.goBack();
  await expect(hello(page, "Aina")).toBeVisible();
  await page.getByRole("button", { name: "Change player" }).click();
  await expect(whosPlaying(page)).toBeVisible();
  await page.goForward();
  await expect(password(page)).toBeVisible();
  await page.goBack();
  await expect(whosPlaying(page)).toBeVisible();
});

test("Back while a PIN is being checked still opens the child's area", async ({ page }) => {
  await openChildrensArea(page);
  await page.route("**/api/child-session", async (route) => {
    await new Promise((done) => setTimeout(done, 400));
    await route.continue();
  });
  await enterAs(page, AINA);
  await page.goBack();
  await expect(whosPlaying(page)).toBeVisible();
  await expect(games(page)).toBeVisible();
  await page.waitForTimeout(200);
  await expect(hello(page, "Aina")).toBeVisible();
});

test("a lost connection says so, and the PIN works once it's back", async ({ page, context }) => {
  await openChildrensArea(page);
  await page.getByRole("button", { name: "Aina" }).click();
  await context.setOffline(true);
  await tap(page, AINA.pin);
  await expect(page.getByRole("alert")).toContainText("We can't reach Learnosaur");
  await expect(eggs(page)).toHaveText("0 of 4");
  await context.setOffline(false);
  await tap(page, AINA.pin);
  await expect(games(page)).toBeVisible();
});

test("a slow PIN is sent once, and says it's opening", async ({ page }) => {
  await openChildrensArea(page);
  await page.getByRole("button", { name: "Aina" }).click();
  let sent = 0;
  await page.route("**/api/child-session", async (route) => {
    sent += 1;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await tap(page, AINA.pin);
  await expect(page.getByText("Opening…")).toBeVisible();
  await tap(page, "99");
  await expect(games(page)).toBeVisible();
  expect(sent).toBe(1);
});

test("the children's area works with the keyboard alone", async ({ page }) => {
  await openChildrensArea(page);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Aina" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(hello(page, "Aina")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "1", exact: true })).toBeFocused();
  // Held down: the browser sends it again and again.
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(eggs(page)).toHaveText("1 of 4");
  await page.keyboard.type("23");
  await expect(eggs(page)).toHaveText("3 of 4");
  await page.keyboard.press("4");
  await expect(games(page)).toBeVisible();
  await expect(hello(page, "Aina")).toBeFocused();
});

test("a problem with handing over doesn't move the button away", async ({ page }) => {
  const parent = await openChildrensArea(page, [AINA]);
  await page.goto("/parent");
  await typeIn(password(page), parent.password);
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page.route("**/api/auth/sign-out", (route) => route.abort());
  const button = page.getByRole("button", { name: "Children's area" });
  const place = async () => {
    const { x = 0, y = 0 } = (await button.boundingBox()) ?? {};
    return { x, y };
  };
  await expect(button).toBeVisible();
  for (const width of [390, 768, 900, 1000, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.reload();
    await expect(button).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const before = await place();
    await button.click();
    await expect(page.getByRole("alert")).toBeVisible();
    const after = await place();
    const moved = Math.hypot(after.x - before.x, after.y - before.y);
    expect.soft(moved, `at ${String(width)} wide`).toBeLessThan(2);
  }
  await expectNothingCutOff(page);
});
