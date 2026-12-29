import { expect, test, type Page } from "@playwright/test";
import { pause } from "./family";
import { expectNothingCutOff, expectWholeWords, setTextSize } from "./looks";
import { silentClip } from "./silence";

/**
 * English games are mostly words. In these five, every text is as long as the AI may write one
 * (`frontend/src/test/wordy.ts`): a game with short ones passes by luck.
 */
const TO_TAP = {
  sort: "[data-bowl]",
  match: "[data-half=top]",
  order: "[data-card]",
  spot: "[data-stone]",
  quick: "[data-flower]",
};
/** Phones without what the browser's own bars take, also held sideways, and a tablet */
const SCREENS = [
  [390, 844],
  [390, 664],
  [375, 553],
  [360, 560],
  [844, 390],
  [740, 360],
  [768, 1024],
] as const;

/**
 * Where everything is on the page. Not on the screen: a tap may scroll to what's tapped. And not
 * the pieces themselves: while one is read aloud, it's drawn a little larger in its place.
 */
const placesOf = (page: Page) =>
  page.locator("[data-stage] li, [data-back]").evaluateAll((all) =>
    all.map((it) => {
      const { x, y, width, height } = it.getBoundingClientRect();
      return [x + scrollX, y + scrollY, width, height].map(Math.round).join();
    }),
  );

/** Try the first thing there, until that's wrong. Says where everything was just before. */
async function goWrong(page: Page, piece: string) {
  for (let tries = 0; tries < 12; tries++) {
    // New pieces have to arrive first.
    await page.waitForTimeout(2_000);
    // The flowers are shuffled. Once in 81 games the first one is right all four times.
    const again = page.getByRole("button", { name: "Play again" });
    if (await again.isVisible()) {
      await again.click();
      await page.waitForTimeout(2_000);
    }
    const before = await placesOf(page);
    await page.locator(piece).first().click();
    if (piece.includes("half")) {
      await pause(page);
      await page.locator("[data-half=bottom]").first().click();
    }
    await page.waitForTimeout(1_500);
    if (await page.getByText("Not quite. Have another look.").isVisible()) return before;
  }
  throw new Error("Every try was right.");
}

async function open(page: Page, type: string, listen: string) {
  await page.goto(`/try/?game=${type}-wordy${listen}`);
  await page.getByRole("button", { name: "Play", exact: true }).click();
}

for (const [type, piece] of Object.entries(TO_TAP))
  for (const listen of ["", "&listen"]) {
    // A reason comes just when a finger is on its way to the next try (`docs/design.md`).
    test(`when a reason comes, nothing below it moves: ${type}${listen}`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.route("**/api/voice/**", (route) =>
        route.fulfill({ contentType: "audio/wav", body: silentClip() }),
      );
      for (const [width, height] of SCREENS) {
        await page.setViewportSize({ width, height });
        await open(page, type, listen);
        const before = await goWrong(page, piece);
        const where = `at ${String(width)} x ${String(height)}`;
        expect.soft(await placesOf(page), where).toEqual(before);
      }
    });

    test(`long words stay whole and nothing is cut off: ${type}${listen}`, async ({ page }) => {
      test.setTimeout(300_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.route("**/api/voice/**", (route) =>
        route.fulfill({ contentType: "audio/wav", body: silentClip() }),
      );
      const looksRight = async () => {
        for (const percent of [200, 100]) {
          await setTextSize(page, percent);
          await expectNothingCutOff(page, [320, 360, 390, 768, 1024, 1440, 2560]);
        }
        await expectWholeWords(page, [360, 375, 390, 768, 1440]);
      };
      await open(page, type, listen);
      await looksRight();
      await goWrong(page, piece);
      await looksRight();
    });
  }
