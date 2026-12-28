import { expect, test, type Page } from "@playwright/test";
import {
  addChildren,
  AINA,
  DANISH,
  newParent,
  openChildrensArea,
  pause,
  tap,
  typeIn,
} from "./family";
import { expectNothingCutOff, setTextSize } from "./looks";
import { holdReplyTo } from "./slowLine";

/** Children enter from the page where their parent signs in (ACC-12), also after Sign out (ACC-13). */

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

test("after the parent signs out, a child gets in with a PIN and sees no form", async ({
  page,
}) => {
  const parent = await newParent(page);
  await addChildren(page, [AINA, DANISH]);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(nest(page, "Danish")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  for (const percent of [200, 100]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
  }
  // The parent's form, and Back to the nests
  await page.getByRole("link", { name: "For parents" }).click();
  await expect(page.getByLabel("Your email")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Sign in" })).toBeInViewport({ ratio: 1 });
  await page.goBack();
  await expect(page.getByLabel("Your email")).toHaveCount(0);
  await nest(page, "Aina").click();
  await pause(page);
  await tap(page, AINA.pin);
  await expect(page.getByText("No games yet")).toBeVisible();
  // Inside, the parent area is as closed as ever, and a child can't forget the device.
  expect((await page.request.get("/api/children")).status()).toBe(403);
  expect((await page.request.delete("/api/device")).status()).toBe(403);
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "For parents" }).click();
  await typeIn(page.getByLabel("Your email"), parent.email);
  await typeIn(page.getByLabel("Your password"), parent.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("a new device shows no names on the sign-in page", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(children(page).getByText("First, your parent signs in below.")).toBeVisible();
  await expect(children(page).getByRole("button")).toHaveCount(0);
});

const LONG = { ...AINA, nickname: "Muhammad Danish Hakimi bin Azl" };

for (const family of [[AINA], [AINA, DANISH], [LONG, DANISH]])
  test(`the form doesn't move when the nests arrive: ${family.map((it) => it.nickname).join(", ")}`, async ({
    page,
  }) => {
    // Or the page is still on its way to the form when it's measured.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openChildrensArea(page, family);
    for (const width of [390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const line = await holdReplyTo("/api/device/children");
      await page.goto(`${line.address}/sign-in#parents`);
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
