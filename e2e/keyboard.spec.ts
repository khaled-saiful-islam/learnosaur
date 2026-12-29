import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, newParent, pause } from "./family";
import { setTextSize } from "./looks";
import { listOf, show } from "./topics";

/** Someone without a mouse has to see where they are, on every page with something held in place. */

/** What's wrong with the place of whatever has the focus. Null: all of it can be seen. */
function whyUnseen(): string | null {
  const focus = document.activeElement;
  if (!focus || focus === document.body) return null;
  // The line around a box is drawn around all of its label.
  const part = focus.closest("label") ?? focus;
  const { left, top, right, bottom } = part.getBoundingClientRect();
  const name = `"${(part.textContent || focus.tagName).slice(0, 50)}"`;
  /** What lies over it at this point, if anything does */
  const over = (x: number, y: number) => {
    const there = document.elementFromPoint(x, y);
    if (!there || part.contains(there) || there.contains(part)) return [];
    return [`<${there.tagName.toLowerCase()} class="${there.getAttribute("class") ?? ""}">`];
  };
  // In a large text field the browser shows the line that's being written, not all of it.
  const end = focus.matches("textarea") ? top + 48 : bottom;
  if (top < 0 || end > window.innerHeight)
    return `${name} is off the screen, ${String(Math.round(top))} to ${String(Math.round(end))}`;
  // Its four sides and its middle. Not the corners, because those are round.
  const across = (left + right) / 2;
  const down = (top + end) / 2;
  const [first] = [
    ...[top + 3, down, end - 3].flatMap((y) => over(across, y)),
    ...[left + 3, right - 3].flatMap((x) => over(x, down)),
  ];
  return first ? `${name} is behind ${first}` : null;
}

/** Go once through the whole page with one key, and say which stops can't be seen. */
async function goThrough(page: Page, key: "Tab" | "Shift+Tab") {
  const unseen: string[] = [];
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  await page.keyboard.press(key);
  const first = await page.evaluateHandle(() => document.activeElement);
  for (let stops = 1; stops < 200; stops++) {
    const why = await page.evaluate(whyUnseen);
    if (why) unseen.push(why);
    await page.keyboard.press(key);
    // After the last stop comes the first one again, or nothing on the page.
    const isRound = await page.evaluate(
      (start) => document.activeElement === start || document.activeElement === document.body,
      first,
    );
    if (isRound) return { stops, unseen };
  }
  throw new Error("The keyboard never gets round this page");
}

// A recording keeps the whole page for each key, and after a thousand keys there's no memory left.
test.use({ trace: "off" });

for (const [name, path] of [
  ["the map", (aina: string) => `/syllabus#${aina}/maths`],
  ["picking what a game practises", (aina: string) => `/make#${aina}/goals`],
  ["making a game", (aina: string) => `/make#${aina}`],
  ["the Games bank", (aina: string) => `/bank#child=${aina}`],
] as const)
  for (const percent of [100, 200])
    test(`the keyboard is always in sight: ${name}, text at ${String(percent)}%`, async ({
      page,
    }) => {
      test.skip(test.info().project.name === "phone", "It looks at every width itself.");
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await newParent(page);
      const [aina = ""] = await addChildren(page, [AINA]);
      await page.goto(path(aina));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      // The topics are longer than the screen, and so is this one.
      if (!["making a game", "the Games bank"].includes(name))
        await show(page, (await listOf(page)).longest.name);
      await setTextSize(page, percent);
      for (const width of [390, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await pause(page); // The bar measures itself again. Nobody presses a key that soon.
        for (const key of ["Tab", "Shift+Tab"] as const) {
          const { stops, unseen } = await goThrough(page, key);
          const where = `${key} at ${String(width)} px`;
          expect.soft(stops, where).toBeGreaterThan(5);
          expect.soft(unseen, where).toEqual([]);
        }
      }
    });
