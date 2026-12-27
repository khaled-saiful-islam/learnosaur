import { expect, test } from "@playwright/test";

test("the server accepts changes from our own page", async ({ page }) => {
  await page.goto("/");
  const status = await page.evaluate(async () => {
    const reply = await fetch("/api/auth/sign-out", { method: "POST" });
    return reply.status;
  });
  expect(status).toBe(204);
});
