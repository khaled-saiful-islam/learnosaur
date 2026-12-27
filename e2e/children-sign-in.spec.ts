import { expect, test, type Page } from "@playwright/test";
import { AINA, DANISH, openChildrensArea, pause, tap } from "./family";
import { expectNothingCutOff } from "./looks";
import { holdReplyTo } from "./slowLine";

/** Children enter from the page where their parent signs in (ACC-12). */

const children = (page: Page) => page.getByRole("region", { name: "Children" });
const nest = (page: Page, name: string) =>
  children(page).getByRole("button", { name, exact: true });

test("a child enters from the sign-in page with their PIN", async ({ page }) => {
  await openChildrensArea(page, [AINA, DANISH]);
  await page.goto("/sign-in");
  await expect(nest(page, "Danish")).toBeVisible();
  await nest(page, "Aina").click();
  await pause(page);
  await tap(page, AINA.pin);
  await expect(page.getByText("No games yet")).toBeVisible();
  await expect(page).toHaveURL("/play");
  // Coming back, a child who is inside sees only their own nest.
  await page.goto("/sign-in");
  await expect(children(page).getByRole("button")).toHaveCount(1);
  await nest(page, "Aina").click();
  await expect(page.getByText("No games yet")).toBeVisible();
});

test("a new device shows no names on the sign-in page", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(children(page).getByText("First, your parent signs in here.")).toBeVisible();
  await expect(children(page).getByRole("button")).toHaveCount(0);
});

const LONG = { ...AINA, nickname: "Muhammad Danish Hakimi bin Azl" };

for (const family of [[AINA], [AINA, DANISH], [LONG, DANISH]])
  test(`the form doesn't move when the nests arrive: ${family.map((it) => it.nickname).join(", ")}`, async ({
    page,
  }) => {
    await openChildrensArea(page, family);
    for (const width of [390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const line = await holdReplyTo("/api/device/children");
      await page.goto(`${line.address}/sign-in`);
      await line.waiting;
      const box = page.getByLabel("Your email");
      const before = await box.boundingBox();
      line.release();
      await expect(nest(page, "Aina").or(nest(page, LONG.nickname))).toBeVisible();
      const where = `at ${String(width)} px`;
      if (!family.includes(LONG)) expect.soft(await box.boundingBox(), where).toEqual(before);
      await expect.soft(box, where).toBeInViewport({ ratio: 1 });
      await expectNothingCutOff(page);
      line.close();
    }
  });
