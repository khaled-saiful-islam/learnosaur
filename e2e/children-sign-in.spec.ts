import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, typeIn, typeYourPin } from "./family";
import { expectNothingCutOff, SCREENS, setTextSize } from "./looks";

/**
 * One page with two ways in (ACC-12). Until someone types a password or a PIN, it says nothing
 * about the family, and the server doesn't either (ACC-13, D-31).
 */

const tab = (page: Page, name: string) => page.getByRole("link", { name, exact: true }).click();
const FAMILY = [AINA, DANISH];

/** Listen from now on. Says every reply that had a child's name in it. */
function listenForNames(page: Page) {
  const heard: string[] = [];
  const all: Promise<void>[] = [];
  page.on("response", (reply) => {
    if (!new URL(reply.url()).pathname.startsWith("/api/")) return;
    all.push(
      reply
        .text()
        .catch(() => "")
        .then((text) => {
          if (FAMILY.some(({ nickname }) => text.includes(nickname))) heard.push(reply.url());
        }),
    );
  });
  return async () => {
    await Promise.all(all);
    return heard;
  };
}

async function expectNoNames(page: Page) {
  const html = await page.content();
  for (const { nickname, avatar } of FAMILY) {
    expect(html).not.toContain(nickname);
    expect(html).not.toContain(`data-avatar="${avatar}"`);
  }
}

test("after the parent signs out, nothing says who lives here", async ({ page }) => {
  await newParent(page);
  await addChildren(page, FAMILY);
  await page.reload();
  await expect(page.getByText("Aina").first()).toBeVisible();
  const names = listenForNames(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Your email")).toBeVisible();
  await expectNoNames(page);
  await tab(page, "Children");
  await expect(typeYourPin(page)).toBeVisible();
  await expectNoNames(page);
  await enterAs(page, { ...AINA, pin: "0000" });
  await expect(page.getByRole("alert")).toHaveText("Not quite. Try again.");
  await expectNoNames(page);
  for (const path of ["/", "/sign-in", "/sign-up", "/play", "/parent", "/syllabus", "/make"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoNames(page);
  }
  for (const path of ["me", "device/children", "children", "child/home", "games"]) {
    const said = await (await page.request.get(`/api/${path}`)).text();
    for (const { nickname } of FAMILY) expect(said, path).not.toContain(nickname);
  }
  expect(await names()).toEqual([]);
  // The browser kept the parent's page in its history, and that opens nothing either.
  await page.goBack();
  await expectNoNames(page);
});

test("a child gets in with only a PIN, and the parent with their password", async ({ page }) => {
  const parent = await newParent(page);
  await addChildren(page, FAMILY);
  await page.getByRole("button", { name: "Sign out" }).click();
  await tab(page, "Children");
  await enterAs(page, DANISH);
  await expect(page.getByRole("heading", { name: "Hi Danish!" })).toBeVisible();
  await expect(page.getByText("Aina")).toHaveCount(0);
  // Inside, the parent area is as closed as ever, and a child can't forget the device.
  expect((await page.request.get("/api/children")).status()).toBe(403);
  expect((await page.request.delete("/api/device")).status()).toBe(403);
  await page.goto("/sign-in");
  await typeIn(page.getByLabel("Your email"), parent.email);
  await typeIn(page.getByLabel("Your password"), parent.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("on a new device, the children's tab says to fetch a parent", async ({ page }) => {
  await page.goto("/");
  await tab(page, "Children");
  await expect(page.getByRole("heading", { name: "Ask your parent to sign in" })).toBeVisible();
  await tab(page, "I'm the parent");
  await expect(page.getByLabel("Your email")).toBeVisible();
});

test("all of the way in is on the first screen, whatever its size", async ({ page }) => {
  await newParent(page);
  await addChildren(page, FAMILY);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Your email")).toBeVisible();
  for (const [path, last] of [
    ["/sign-in", "Sign in"],
    ["/play", "Rub out"],
    ["/parent", "Open"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: last, exact: true })).toBeVisible();
    for (const [width, height] of SCREENS) {
      await page.setViewportSize({ width, height });
      const where = `${path} at ${String(width)} x ${String(height)}`;
      for (const thing of [
        page.getByRole("link", { name: "Parents", exact: true }),
        page.getByRole("link", { name: "Children", exact: true }),
        page.getByRole("button", { name: last, exact: true }),
      ])
        await expect.soft(thing, where).toBeInViewport({ ratio: 1 });
    }
    await expectNothingCutOff(page);
    await setTextSize(page, 200);
    await expectNothingCutOff(page);
    await setTextSize(page, 100);
  }
});
