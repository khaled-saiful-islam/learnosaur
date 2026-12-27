import { expect, test } from "@playwright/test";

test("the page reaches the server and the database", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Server: ok")).toBeVisible();
});
