import { expect, type Page } from "@playwright/test";

const WIDTHS = [390, 768, 1024, 1440];
/** The screens we promise to fit. `design.md` says what must be on the first one. */
export const SCREENS = [
  [390, 844],
  [375, 667],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1440, 900],
] as const;

/**
 * What's measured first can be drawn a moment later still on a busy computer. So look again for this
 * long. What's really cut off stays cut off.
 */
const settled = { timeout: 1_500, intervals: [50, 100, 200] };

/** No page may scroll sideways, cut its text off, cover it, or let two pieces of text overlap. */
export async function expectNothingCutOff(page: Page, widths = WIDTHS) {
  const before = page.viewportSize();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(drawnAgain);
    await expect
      .poll(() => page.evaluate(findProblems), { ...settled, message: `at ${String(width)} px` })
      .toEqual([]);
  }
  await backTo(page, before);
}

/** The size it was before. What a page of that size shows, such as an arrow, is there again. */
async function backTo(page: Page, size: ReturnType<Page["viewportSize"]>) {
  if (!size) return;
  await page.setViewportSize(size);
  await page.evaluate(drawnAgain);
}

/** With text of the usual size, no word in there is broken, however long. Not even with a hyphen. */
export async function expectWholeWords(page: Page, widths: number[], where = "body") {
  const before = page.viewportSize();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(drawnAgain);
    await expect
      .configure({ soft: true })
      .poll(() => page.evaluate(findSplitWords, where), {
        ...settled,
        message: `at ${String(width)} px`,
      })
      .toEqual([]);
  }
  await backTo(page, before);
}

function findSplitWords(where: string): string[] {
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const split: string[] = [];
  while (words.nextNode()) {
    const node = words.currentNode as Text;
    if (!node.parentElement?.closest(where) || !node.parentElement.checkVisibility()) continue;
    for (const { 0: word, index } of node.data.matchAll(/[^\s-]+/g)) {
      const place = document.createRange();
      place.setStart(node, index);
      place.setEnd(node, index + word.length);
      const lines = new Set([...place.getClientRects()].map(({ top }) => Math.round(top)));
      if (lines.size > 1) split.push(word);
    }
  }
  return split;
}

/** Some drawings are measured first, and stand in their new place one moment later. */
const drawnAgain = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        resolve();
      }),
    ),
  );

function findProblems(): string[] {
  const root = document.documentElement;
  // From the top, where nothing is held back yet: a name that stays in sight lies over a line then.
  window.scrollTo(0, 0);
  const TEXTS = "h1, h2, h3, p, li, label, a, button, input, textarea";
  /** Each line of words to see, without the drawings around them. */
  const linesOf = (element: HTMLElement) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const lines: DOMRect[] = [];
    while (walker.nextNode()) {
      if (walker.currentNode.parentElement?.closest(".sr-only")) continue;
      const words = document.createRange();
      words.selectNodeContents(walker.currentNode);
      lines.push(...words.getClientRects());
    }
    return lines;
  };
  /** A line of a list can also be a drawing, such as a plate, and those may touch. */
  const boxOf = (element: HTMLElement) => {
    if (element.tagName !== "LI") return element.getBoundingClientRect();
    const lines = linesOf(element);
    const left = Math.min(...lines.map((line) => line.left));
    const top = Math.min(...lines.map((line) => line.top));
    const right = Math.max(...lines.map((line) => line.right));
    const bottom = Math.max(...lines.map((line) => line.bottom));
    return lines.length > 0 ? new DOMRect(left, top, right - left, bottom - top) : new DOMRect();
  };
  // A bar that stays at the bottom of the screen lies over the page on purpose. Measure it where
  // it ends up, below everything.
  const bars = document.querySelectorAll<HTMLElement>("[data-held]");
  bars.forEach((bar) => (bar.style.position = "static"));
  // A nest grows while its name is read out. That's larger for a moment, and not cut off.
  const nests = document.querySelectorAll<HTMLElement>("[data-bowl]");
  nests.forEach((nest) => (nest.style.cssText += "scale: none; transition: none"));
  const texts = [...document.querySelectorAll<HTMLElement>(TEXTS)]
    // Words only for screen readers are hidden on purpose.
    .filter(
      (element) =>
        element.checkVisibility({ visibilityProperty: true }) && !element.matches(".sr-only"),
    )
    .map((element) => ({ element, box: boxOf(element) }));
  bars.forEach((bar) => (bar.style.position = ""));
  const name = (element: HTMLElement) =>
    `<${element.tagName.toLowerCase()}> ${(element.textContent || element.getAttribute("name") || "").slice(0, 40)}`;

  const isCutOff = (element: HTMLElement) => {
    const { overflowY, display } = getComputedStyle(element);
    const wide = display !== "inline" && element.scrollWidth > element.clientWidth + 1;
    const tall = overflowY !== "visible" && element.scrollHeight > element.clientHeight + 1;
    return wide || tall || [...element.querySelectorAll<HTMLElement>("span, b, bdi")].some(hides);
  };
  /** Words inside it that end in "…", or just end */
  const hides = (part: HTMLElement) => {
    if (getComputedStyle(part).overflow === "visible" || part.matches(".sr-only")) return false;
    const { bottom, right } = part.getBoundingClientRect();
    return linesOf(part).some(
      (line) => line.y + line.height / 2 > bottom || line.right > right + 1,
    );
  };

  /** "100" over two lines reads as 10 and 0. Only a very long word may break. */
  const splitWords = (element: HTMLElement) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const split: string[] = [];
    while (walker.nextNode()) {
      const { data } = walker.currentNode as Text;
      for (const { 0: word, index } of data.matchAll(/[^\s-]+/g)) {
        const place = document.createRange();
        place.setStart(walker.currentNode, index);
        place.setEnd(walker.currentNode, index + word.length);
        const lines = new Set([...place.getClientRects()].map(({ top }) => Math.round(top)));
        if (word.length <= 10 && lines.size > 1) split.push(word);
      }
    }
    return split;
  };

  /** Look along each line of text. Something else on top means nobody can read it. */
  const isCovered = (element: HTMLElement) => {
    const lines = () => {
      if (element.tagName === "LI") return linesOf(element);
      const all = document.createRange();
      all.selectNodeContents(element);
      return [...all.getClientRects()];
    };
    const isUnder = (line?: DOMRect) =>
      line !== undefined &&
      // A drawing beside the words may only touch the end of a line.
      [0.02, 0.25, 0.5, 0.75, 0.98].some((part) => {
        const x = line.x + line.width * part;
        const top = document.elementFromPoint(x, line.y + line.height / 2);
        return top !== null && !element.contains(top) && !top.contains(element);
      });
    element.scrollIntoView({ block: "center" });
    return lines().some((line, i) => {
      if (!isUnder(line)) return false;
      // Large text can be taller than the screen, and then it's read line by line.
      window.scrollBy(0, (lines()[i]?.y ?? 0) - window.innerHeight / 2);
      return isUnder(lines()[i]);
    });
  };

  /** Pieces of paper hold drawings too, such as the eggs of a PIN. */
  const papers = [...document.querySelectorAll<HTMLElement>(".cut")].filter((paper) => {
    const { left, right } = paper.getBoundingClientRect();
    return paper.checkVisibility() && (left < 0 || right > root.clientWidth);
  });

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

  const problems = [
    ...(root.scrollWidth > root.clientWidth ? ["the page scrolls sideways"] : []),
    ...texts.flatMap(({ element, box }) => [
      ...(box.left < 0 || box.right > root.clientWidth ? [`${name(element)} is off the page`] : []),
      ...(isCutOff(element) ? [`${name(element)} is cut off`] : []),
      ...(isCovered(element) ? [`${name(element)} is covered`] : []),
      ...splitWords(element).map((word) => `"${word}" is split over two lines`),
    ]),
    ...papers.map((paper) => `<${paper.className}> is off the page`),
    ...overlapping,
  ];
  nests.forEach((nest) => {
    nest.style.scale = "";
    nest.style.transition = "";
  });
  return problems;
}

/** Dark words are only readable in the sky, not on the dark hill or the volcano. */
export async function expectDarkWordsInTheSky(
  page: Page,
  screens: readonly (readonly [number, number])[] = SCREENS,
) {
  const before = page.viewportSize();
  for (const [width, height] of screens)
    for (const percent of [100, 125, 150, 200]) {
      await page.setViewportSize({ width, height });
      await setTextSize(page, percent);
      const where = `at ${String(width)} x ${String(height)}, text ${String(percent)}%`;
      expect.soft(await page.evaluate(findWordsOnDarkLand), where).toEqual([]);
    }
  await setTextSize(page, 100);
  await backTo(page, before);
}

function findWordsOnDarkLand(): string[] {
  const DARK = ["hill", "wine", "plum", "verm"].map((name) => `var(--color-${name})`);
  /** A sheet that covers the land, so what lies behind it doesn't matter */
  const isPaper = (it: Element) => it.matches(".on-paper");
  const words = [
    ...document.querySelectorAll("h1, h1 + p, h1 + div p, [data-in-the-sky], [data-sky] p"),
  ].filter((element) => !element.matches(".cut"));
  return words.flatMap((element) => {
    element.scrollIntoView({ block: "center" });
    const text = document.createRange();
    text.selectNodeContents(element);
    const onDark = [...text.getClientRects()].some(({ left, right, top, bottom }) => {
      for (let x = left + 1; x < right; x += 10)
        for (const y of [top + 4, bottom - 4]) {
          const [under] = document
            .elementsFromPoint(x, y)
            .filter((it) => it.closest("svg")?.matches(".scenery") || isPaper(it));
          if (DARK.includes(under?.getAttribute("fill") ?? "")) return true;
        }
      return false;
    });
    return onDark ? [element.textContent.slice(0, 40)] : [];
  });
}

/** What a browser does when someone chooses a bigger text size. */
export async function setTextSize(page: Page, percent: number) {
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = `${String(size)}%`;
  }, percent);
  await page.evaluate(drawnAgain);
}
