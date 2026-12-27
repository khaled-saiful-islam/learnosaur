import { expect, type Page } from "@playwright/test";

const WIDTHS = [390, 768, 1024, 1440];

/** No page may scroll sideways, cut its text off, cover it, or let two pieces of text overlap. */
export async function expectNothingCutOff(page: Page) {
  const before = page.viewportSize();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(findProblems), `at ${String(width)} px`).toEqual([]);
  }
  if (before) await page.setViewportSize(before);
}

function findProblems(): string[] {
  const root = document.documentElement;
  const texts = [...document.querySelectorAll<HTMLElement>("h1, h2, p, label, a, button, input")]
    .filter((element) => element.checkVisibility())
    .map((element) => ({ element, box: element.getBoundingClientRect() }));
  const name = (element: HTMLElement) =>
    `<${element.tagName.toLowerCase()}> ${(element.textContent || element.getAttribute("name") || "").slice(0, 40)}`;

  const isCutOff = (element: HTMLElement) => {
    const { overflowY, display } = getComputedStyle(element);
    const wide = display !== "inline" && element.scrollWidth > element.clientWidth + 1;
    const tall = overflowY !== "visible" && element.scrollHeight > element.clientHeight + 1;
    return wide || tall;
  };

  /** Look at the middle of each line of text. Something else on top means nobody can read it. */
  const isCovered = (element: HTMLElement) => {
    element.scrollIntoView({ block: "center" });
    const text = document.createRange();
    text.selectNodeContents(element);
    return [...text.getClientRects()].some((line) => {
      const top = document.elementFromPoint(line.x + line.width / 2, line.y + line.height / 2);
      return top && !element.contains(top) && !top.contains(element);
    });
  };

  const overlapping = texts.flatMap(({ element: a, box: one }, i) =>
    texts.slice(i + 1).flatMap(({ element: b, box: two }) => {
      const inside = a.contains(b) || b.contains(a);
      // The button that shows a password sits inside its field on purpose.
      if (inside || a.tagName === "INPUT" || b.tagName === "INPUT") return [];
      const across = Math.min(one.right, two.right) - Math.max(one.left, two.left);
      const down = Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top);
      return across > 1 && down > 1 ? [`${name(a)} overlaps ${name(b)}`] : [];
    }),
  );

  return [
    ...(root.scrollWidth > root.clientWidth ? ["the page scrolls sideways"] : []),
    ...texts.flatMap(({ element, box }) => [
      ...(box.left < 0 || box.right > root.clientWidth ? [`${name(element)} is off the page`] : []),
      ...(isCutOff(element) ? [`${name(element)} is cut off`] : []),
      ...(isCovered(element) ? [`${name(element)} is covered`] : []),
    ]),
    ...overlapping,
  ];
}

/** What a browser does when someone chooses a bigger text size. */
export const setTextSize = (page: Page, percent: number) =>
  page.evaluate((size) => {
    document.documentElement.style.fontSize = `${String(size)}%`;
  }, percent);
