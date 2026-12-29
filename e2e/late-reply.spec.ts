import http from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type Page } from "@playwright/test";
import { AINA, newEmail, openChildrensArea, pause, tap, typeIn, typeYourPin } from "./family";
import { holdReplyTo } from "./slowLine";

/**
 * On a slow line, someone asks for their area and then goes somewhere else. By the time the reply
 * comes, somebody else may be holding the device, so nothing may open (ACC-10, D-21).
 */

const password = (page: Page) => page.getByLabel("Your password");
const link = (page: Page, name: string) => page.getByRole("link", { name }).click();
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const signOut = (page: Page) => page.getByRole("button", { name: "Sign out" });
const comeBackTo = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));

/** Not now, not when the page asks again, and not when the app is opened again. */
async function expectParentAreaClosed(page: Page, address: string) {
  const look = async () => {
    await page.waitForTimeout(500);
    await expect(signOut(page)).toHaveCount(0);
    expect((await page.request.get("/api/children")).status()).toBeGreaterThanOrEqual(401);
  };
  await look();
  await comeBackTo(page);
  await look();
  for (const path of ["/", "/parent"]) {
    await page.goto(address + path);
    await look();
  }
}

const anotherSite = async (page: Page) => {
  const site = http.createServer((_, answer) => {
    answer.setHeader("Content-Type", "text/html").end("<h1>Another site</h1>");
  });
  await new Promise<void>((resolve) => site.listen(0, resolve));
  await page.goto(`http://127.0.0.1:${String((site.address() as AddressInfo).port)}`);
  site.close();
};

const WAYS_TO_LEAVE: Record<string, (page: Page, address: string) => Promise<unknown>> = {
  "a link": (page) => link(page, "Children"),
  Back: (page) => page.goBack(),
  "the address bar": (page, address) => page.goto(`${address}/play`),
  "another site": anotherSite,
};

for (const [way, leave] of Object.entries(WAYS_TO_LEAVE))
  test(`a late reply opens nothing after leaving by ${way}`, async ({ page }) => {
    const parent = await openChildrensArea(page, [AINA]);
    const line = await holdReplyTo("/api/parent-session");
    await page.goto(line.address);
    await link(page, "Parents");
    await link(page, "Children");
    await page.goto(`${line.address}/parent`);
    await typeIn(password(page), parent.password);
    await press(page, "Open");
    await line.waiting;
    await leave(page, line.address);
    line.release();
    await expectParentAreaClosed(page, line.address);
    line.close();
  });

for (const [way, leave] of [
  ["a link", (page: Page) => link(page, "Parents")],
  ["Back", (page: Page) => page.goBack()],
] as const)
  test(`a late reply to a PIN opens nothing after leaving by ${way}`, async ({ page }) => {
    await openChildrensArea(page, [AINA]);
    const line = await holdReplyTo("/api/child-session");
    await page.goto(`${line.address}/sign-in`);
    await link(page, "Children");
    await tap(page, AINA.pin);
    await line.waiting;
    await leave(page);
    await expect(page).toHaveURL(/sign-in$/);
    line.release();
    await page.waitForTimeout(500);
    expect(await (await page.request.get("/api/me")).json()).toEqual({
      role: "device",
      child: null,
    });
    for (const come of [() => link(page, "Children"), () => page.goto(`${line.address}/play`)]) {
      await come();
      await expect(typeYourPin(page)).toBeVisible();
      await expect(page.getByText(AINA.nickname)).toHaveCount(0);
    }
    await tap(page, AINA.pin);
    await expect(page.getByRole("heading", { name: `Hi ${AINA.nickname}!` })).toBeVisible();
    line.close();
  });

for (const sent of [true, false])
  test(`a page the browser kept starts again, with the password ${sent ? "sent" : "not sent"}`, async ({
    page,
    context,
    browserName,
  }) => {
    const keeps = { chromium: true, firefox: !sent, webkit: false }[browserName];
    test.skip(!keeps, "This browser doesn't keep the page here, so there's nothing to test");
    // The development server's live connection would stop Firefox from keeping the page.
    await page.routeWebSocket(/.*/, () => undefined);
    // Playwright loses sight of a page that comes back to life, so the page tells the slow line.
    await page.addInitScript(() => {
      window.addEventListener("pageshow", ({ persisted }) => {
        const seen =
          persisted && !document.getElementById("root")?.hidden
            ? "kept, and in sight"
            : persisted
              ? "kept"
              : "new";
        navigator.sendBeacon(`/shown?${seen}`);
      });
    });
    const parent = await openChildrensArea(page, [AINA]);
    const line = await holdReplyTo("/api/parent-session");
    const shown = () =>
      line.asked.filter((it) => it.startsWith("/shown")).map((it) => decodeURI(it.slice(7)));
    await page.goto(`${line.address}/parent`);
    await typeIn(password(page), parent.password);
    if (sent) {
      await press(page, "Open");
      await line.waiting;
    }
    await anotherSite(page);
    line.release();
    await page.evaluate(() => {
      window.history.back();
    });
    // Firefox's test tool can report the same moment more than once.
    await expect
      .poll(() => [...new Set(shown())].concat(shown().at(-1) ?? ""))
      .toEqual(["new", "kept", "new"]);
    const later = await context.newPage();
    await later.goto(`${line.address}/parent`);
    await expect(password(later)).toHaveValue("");
    await expectParentAreaClosed(later, line.address);
    line.close();
  });

test("a page the browser kept says so when it's slow to start again", async ({
  page,
  browserName,
}) => {
  test.skip(browserName === "webkit", "It never keeps a page alive here");
  await page.routeWebSocket(/.*/, () => undefined);
  await page.addInitScript(() => {
    const tell = (what: string) => navigator.sendBeacon(`/shown?${what}`);
    window.addEventListener("pageshow", ({ persisted }) => {
      if (!persisted) {
        tell("new");
        return;
      }
      const message = document.getElementById("no-app");
      const look = () => tell(message?.checkVisibility() ? "message" : "nothing");
      setTimeout(look, 1_000);
      setTimeout(look, 6_000);
      setTimeout(() => message?.querySelector("button")?.click(), 6_500);
    });
  });
  // Opened by a link, so the first time anyone asks for this address is after Back.
  const line = await holdReplyTo("/sign-in");
  await page.goto(`${line.address}/sign-up`);
  await link(page, "Sign in");
  await typeIn(password(page), "dino-eggs-42");
  await anotherSite(page);
  await page.evaluate(() => {
    window.history.back();
  });
  const shown = () =>
    line.asked.filter((it) => it.startsWith("/shown")).map((it) => it.slice("/shown?".length));
  await expect.poll(() => [...new Set(shown())], { timeout: 15_000 }).toContain("message");
  line.release();
  await expect
    .poll(() => [...new Set(shown())].concat(shown().at(-1) ?? ""))
    .toEqual(["new", "nothing", "message", "new"]);
  line.close();
});

test("a late reply to signing in opens nothing after Back", async ({ page }) => {
  const parent = await openChildrensArea(page, [AINA]);
  const line = await holdReplyTo("/api/auth/sign-in");
  await page.goto(`${line.address}/parent`);
  await link(page, "Use another account");
  await typeIn(page.getByLabel("Your email"), parent.email);
  await typeIn(password(page), parent.password);
  await press(page, "Sign in");
  await line.waiting;
  await page.goBack();
  line.release();
  await expectParentAreaClosed(page, line.address);
  line.close();
});

test("a new account doesn't open after leaving while the egg hatches", async ({
  page,
  baseURL,
}) => {
  await page.goto("/sign-up");
  await typeIn(page.getByLabel("Your email"), newEmail());
  await typeIn(page.getByLabel("Choose a password"), "dino-eggs-42");
  await page.getByRole("checkbox").check();
  const made = page.waitForResponse("**/api/auth/sign-up");
  await press(page, "Create account");
  await made;
  // On a phone the page scrolls, and "Sign in" is then where "Create account" was
  await pause(page);
  await link(page, "Sign in");
  await expect(page).toHaveURL(/sign-in$/);
  await page.waitForTimeout(1500);
  await expectParentAreaClosed(page, baseURL ?? "");
});

test("a slow line still opens for a parent who waits", async ({ page }) => {
  const parent = await openChildrensArea(page, [AINA]);
  const line = await holdReplyTo("/api/parent-session");
  await page.goto(`${line.address}/parent`);
  await typeIn(password(page), parent.password);
  await press(page, "Open");
  await line.waiting;
  // They look at another app, and come back
  await comeBackTo(page);
  await page.waitForTimeout(500);
  line.release();
  await expect(signOut(page)).toBeVisible();
  await page.reload();
  await expect(signOut(page)).toBeVisible();
  line.close();
});
