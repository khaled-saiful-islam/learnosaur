/**
 * Makes every icon from `frontend/public/icons/icon.svg`. How to run it: docs/how-we-work.md.
 */
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const FOLDER = "/icons";
/** An iPhone and Android cut the full square to their own shape. Computers show it as it is. */
const FULL = "";
const ROUNDED = "svg { border-radius: 22% }";
/** A browser tab is tiny, so it gets the egg alone, as large as it can be. */
const EGG_ONLY = "#ground { display: none } svg { scale: 1.32 }";

const ICONS = [
  { name: "icon-192", size: 192, look: ROUNDED },
  { name: "icon-512", size: 512, look: ROUNDED },
  { name: "maskable-512", size: 512, look: FULL },
  { name: "apple-touch-icon", size: 180, look: FULL },
  { name: "favicon", size: 96, look: EGG_ONLY },
];

const drawing = readFileSync(`${FOLDER}/icon.svg`, "utf8");
const browser = await chromium.launch();
for (const { name, size, look } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<style>body { margin: 0 } svg { display: block } ${look}</style>${drawing}`,
  );
  await page.screenshot({ path: `${FOLDER}/${name}.png`, omitBackground: true });
}
await browser.close();
