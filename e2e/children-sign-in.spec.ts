import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, typeIn, typeYourPin } from "./family";
import { boxesOf, framesOf, pixelsThatMoved, placesWhile } from "./frames";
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

/** Where everything stands that both tabs have. */
const standing = (page: Page) =>
  page.evaluate(() => {
    const place = (what: string) => {
      const box = document.querySelector(what)?.getBoundingClientRect();
      return box ? [box.x, box.y, box.width, box.height].map(Math.round) : `${what} isn't there`;
    };
    const things = ["tabs", "egg", "paper"].map((name) => `[data-door="${name}"]`);
    return Object.fromEntries([...things, "main svg.scenery"].map((it) => [it, place(it)]));
  });

/** A family's device where nobody is in, so the tab for children asks for a PIN */
async function familysDevice(page: Page) {
  await newParent(page);
  await addChildren(page, FAMILY);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Your email")).toBeVisible();
}
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

test("both tabs have everything in the same place, whatever the screen", async ({ page }) => {
  const compare = async (children: string) => {
    for (const [width, height] of [...SCREENS, [2560, 1267] as const]) {
      await page.setViewportSize({ width, height });
      await page.goto("/sign-in");
      await expect(heading(page, "Sign in")).toBeVisible();
      const before = await standing(page);
      await tab(page, "Children");
      await expect(heading(page, children)).toBeVisible();
      const where = `${children} at ${String(width)} x ${String(height)}`;
      await expect.soft.poll(() => standing(page), where).toEqual(before);
    }
  };
  await compare("Ask your parent to sign in");
  await familysDevice(page);
  await compare("Type your PIN");
});

test("from one tab to the other only the words change, in every frame", async ({ page }) => {
  await familysDevice(page);
  const changing = ["words", "tabs", "job"].map((name) => `[data-door="${name}"]`);
  await page.mouse.move(5, 5);
  // The page still rises after signing out.
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  for (const [name, next] of [
    ["Children", "Type your PIN"],
    ["Parents", "Sign in"],
  ] as const) {
    const before = await boxesOf(page, changing);
    const frames = await framesOf(page, async () => {
      // Without the mouse, because the tab under it gets another colour.
      await page.getByRole("link", { name, exact: true }).press("Enter");
      await expect(heading(page, next)).toBeVisible();
    });
    // It's a movement and not a jump, and all the rest stands still. The owner saw it flicker.
    expect(frames.length).toBeGreaterThan(8);
    const boxes = [...before, ...(await boxesOf(page, changing))];
    expect(await pixelsThatMoved(page, frames, boxes), name).toEqual(frames.map(() => 0));
  }
});

const theyGlide = (places: Record<string, number[]>) => {
  for (const [part, seen] of Object.entries(places)) {
    const [first = 0, last = 0] = [seen.at(0), seen.at(-1)];
    const way = Math.abs(last - first);
    if (way < 1) continue; // On a phone only the end of the paper is somewhere else.
    // The largest step between two frames. A jump is the whole way at once. On a scrolled phone the
    // tabs only move at the end, at the speed that the paper has by then.
    const steps = seen.slice(1).map((it, i) => Math.abs(it - (seen[i] ?? it)));
    expect
      .soft(Math.max(...steps), `${part}, on a way of ${String(way)}`)
      .toBeLessThan(Math.max(way / 2, 20));
  }
  expect(places.paper?.length).toBeGreaterThan(8);
};

test("a tab with more on it lets the picture glide, and it never jumps", async ({ page }) => {
  await page.goto("/sign-up");
  await expect(heading(page, "Create your account")).toBeVisible();
  await expect(page.getByRole("link", { name: "Parents", exact: true })).toBeVisible();
  const toChildren = async () => {
    await page.getByRole("link", { name: "Children", exact: true }).press("Enter");
    await expect(heading(page, "Ask your parent to sign in")).toBeVisible();
  };
  theyGlide(await placesWhile(page, ["paper", "egg", "tabs"], toChildren));
  await page.goBack();
  await expect(heading(page, "Create your account")).toBeVisible();
  // In a low window they may have scrolled down a little, with the tabs still in sight.
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 1440, height: 640 });
  await page.evaluate(() => {
    window.scrollTo(0, 70);
  });
  theyGlide(await placesWhile(page, ["paper", "egg", "tabs"], toChildren));
  const goBack = async () => {
    await page.goBack();
    await expect(heading(page, "Create your account")).toBeVisible();
  };
  theyGlide(await placesWhile(page, ["paper", "egg", "tabs"], goBack));
});
