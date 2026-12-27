import { expect, test } from "@playwright/test";

test("the page reaches the server and the database", async ({ page }) => {
  await page.goto("/");
  const reply = await page.request.get("/api/health");
  expect(await reply.json()).toEqual({ status: "ok", database: "ok" });
});
