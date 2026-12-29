import { expect, test, type Page } from "@playwright/test";
import { newParent, pause, typeIn } from "./family";
import { expectNothingCutOff, setTextSize } from "./looks";

type Child = { nickname: string; dinosaur: string; year: string; pin: string };

const LONGEST = "Muhammad Danish Hakimi bin Azl";
/** As wide as 30 letters can be, with no space to break at */
const WIDEST = "W".repeat(30);
const AINA = { nickname: "Aina", dinosaur: "Stegosaurus", year: "3", pin: "1234" };

async function fillIn(page: Page, { nickname, dinosaur, year, pin }: Child) {
  await typeIn(page.getByLabel("Nickname"), nickname);
  await page.getByRole("radio", { name: dinosaur }).check();
  await page.getByRole("radio", { name: year, exact: true }).check();
  await typeIn(page.getByLabel("PIN"), pin);
}
const save = (page: Page) => page.getByRole("button", { name: "Save" }).click();
const says = (page: Page, text: string) => expect(page.getByRole("status")).toContainText(text);

test("a parent adds two children, changes one and deletes the other", async ({ page }) => {
  await newParent(page);
  await fillIn(page, AINA);
  await save(page);
  await says(page, "Aina's nest is ready.");
  await page.getByRole("button", { name: "Add a child" }).click();
  await fillIn(page, { nickname: "小明🦖", dinosaur: "Long-neck", year: "6", pin: "5678" });
  await save(page);
  await says(page, "小明🦖's nest is ready.");
  await expect(page.getByRole("button", { name: "Add a child" })).toHaveCount(0);

  await page.getByRole("button", { name: "Change details" }).click();
  await page.getByRole("radio", { name: "5", exact: true }).check();
  await save(page);
  await says(page, "Saved.");
  await page.reload();
  // The nest that was open is open again.
  await expect(page.getByRole("button", { name: "小明🦖 Year 5", pressed: true })).toBeVisible();

  await page.getByRole("button", { name: "Aina Year 3" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete Aina" }).click();
  await says(page, "Aina's nest is deleted.");
  await expect(page.getByRole("button", { name: "Add a child" })).toBeVisible();
});

test("two parents can change the same child at the same time", async ({ page, browser }) => {
  await newParent(page);
  await fillIn(page, AINA);
  await save(page);
  await says(page, "Aina's nest is ready.");
  const theirPhone = await browser.newContext({
    storageState: await page.context().storageState(),
  });
  const other = await theirPhone.newPage();
  await other.goto("/parent");
  await pause(page); // On a phone "Change details" is where "Save" was a moment ago.
  for (const it of [page, other]) await it.getByRole("button", { name: "Change details" }).click();

  await other.getByRole("radio", { name: "4", exact: true }).check();
  await save(other);
  await says(other, "Saved.");
  await typeIn(page.getByLabel("Nickname"), "Aina S");
  await save(page);
  await says(page, "Saved.");
  await expect(page.getByRole("button", { name: "Aina S Year 4" })).toBeVisible();
  await theirPhone.close();
});

/** Buttons to press on the way. The last one gets a double tap. */
const DOUBLE_TAPS = [
  ["Change details"],
  ["Change details", "Cancel"],
  ["New PIN"],
  ["New PIN", "Cancel"],
  ["Delete"],
  ["Delete", "Keep Muhammad"],
  ["Delete account"],
  ["Delete account", "Keep my account"],
];
for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
] as const)
  test(`a double tap does the same as one tap, at ${width} wide`, async ({ page }, { project }) => {
    test.skip(project.name === "phone" ? width > 1000 : width < 1000, "The other project does it.");
    // It opens the page 24 times.
    test.slow();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height });
    await newParent(page);
    for (const nickname of ["Muhammad", "Zara Lim"]) {
      if (nickname !== "Muhammad") await page.getByRole("button", { name: "Add a child" }).click();
      await fillIn(page, { ...AINA, nickname });
      await save(page);
      await says(page, "ready");
    }
    for (const names of DOUBLE_TAPS) {
      const seen: string[] = [];
      for (const [taps, across] of [
        [1, 0.5],
        [2, 0.25],
        [2, 0.75],
      ] as const) {
        // Without the nest that was open last, so each time starts with Muhammad's.
        await page.goto("/parent");
        for (const [i, name] of names.entries()) {
          // The app takes typing as a sign that the next press is a new one, so no need to wait.
          await page.evaluate(() => document.dispatchEvent(new Event("input")));
          const button = page.getByRole("button", { name, exact: true });
          await button.scrollIntoViewIfNeeded();
          const box = await button.boundingBox();
          if (!box) throw new Error(`${name} isn't on the page.`);
          const clickCount = i === names.length - 1 ? taps : 1;
          await page.mouse.click(box.x + box.width * across, box.y + box.height / 2, {
            clickCount,
          });
        }
        seen.push(await page.getByRole("main").ariaSnapshot());
      }
      for (const twice of seen.slice(1))
        expect(twice, `A double tap on ${String(names.at(-1))} did something else.`).toBe(seen[0]);
    }
    expect((await (await page.request.get("/api/children")).json()) as unknown[]).toHaveLength(2);
  });

test("adding a child works with the keyboard alone", async ({ page }) => {
  await newParent(page);
  await page.getByLabel("Nickname").focus();
  await page.keyboard.type("Aina");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "T. rex" })).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "2", exact: true })).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.type("1234");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Aina Year 2" })).toBeVisible();
});

test("nothing is cut off on the parent's home", async ({ page }) => {
  await newParent(page);
  await save(page);
  await expect(page.getByText("Choose a dinosaur.")).toBeVisible();
  await expectNothingCutOff(page);
  await fillIn(page, { ...AINA, nickname: LONGEST });
  await expectNothingCutOff(page);
  await save(page);
  await page.getByRole("button", { name: "Add a child" }).click();
  await fillIn(page, { ...AINA, nickname: WIDEST });
  await save(page);
  await says(page, `${WIDEST}'s nest is ready.`);
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "New PIN" }).click();
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete account" }).click();
  await expectNothingCutOff(page);
});

test("larger text still fits on the parent's home", async ({ page }) => {
  await newParent(page);
  await setTextSize(page, 200);
  await fillIn(page, { ...AINA, nickname: "Danish Hakimi" });
  await expectNothingCutOff(page);
  await save(page);
  await says(page, "ready");
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Add a child" }).click();
  await expectNothingCutOff(page);
});

test("forgetting the device in one tab takes the names away in the other", async ({
  page,
  context,
}) => {
  await newParent(page);
  await fillIn(page, AINA);
  await save(page);
  await says(page, "ready");
  const other = await context.newPage();
  await other.goto("/parent");
  await other.getByRole("button", { name: "Forget this device" }).click();
  await expect(other.getByLabel("Your password")).toBeVisible();

  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByLabel("Your password")).toBeVisible();
  await expect(page.getByText("Aina")).toHaveCount(0);
});

test("a parent deletes their account, and it's gone", async ({ page }) => {
  const parent = await newParent(page);
  await page.getByRole("button", { name: "Delete account" }).click();
  await typeIn(page.getByLabel("Your password"), parent.password);
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page.goto("/sign-in");
  await typeIn(page.getByLabel("Your email"), parent.email);
  await typeIn(page.getByLabel("Your password"), parent.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
});
