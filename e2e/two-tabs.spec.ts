import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, newParent } from "./family";

/** The parent's home in two tabs. Neither tab is ever left or looked at again. */
async function openTwice(page: Page) {
  await newParent(page);
  await addChildren(page, [AINA]);
  const other = await page.context().newPage();
  for (const tab of [page, other]) {
    await tab.goto("/parent");
    await expect(tab.getByRole("button", { name: "Change details" })).toBeVisible();
  }
  return other;
}

for (const [name, leads] of [
  ["Children's area", "For parents"],
  ["Sign out", "For parents"],
  ["Forget this device", "Welcome back"],
] as const)
  test(`${name} also closes the parent's other tab`, async ({ page }) => {
    const other = await openTwice(page);
    await other.getByRole("button", { name: "Change details" }).click();
    await page.getByRole("button", { name, exact: true }).click();
    await expect(other.getByRole("heading", { name: leads })).toBeVisible({ timeout: 3_000 });
    await expect(other.getByLabel("Nickname")).toHaveCount(0);
  });

test("the other tab closes even when it can't reach the server", async ({ page }) => {
  const other = await openTwice(page);
  await other.route("**/api/**", (route) => route.abort());
  await page.getByRole("button", { name: "Children's area" }).click();
  await expect(other.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 3_000 });
  await expect(other.getByText("Aina")).toHaveCount(0);
});
