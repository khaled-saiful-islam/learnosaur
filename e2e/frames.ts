import type { Page } from "@playwright/test";

/** Left, top, right and bottom, in pixels */
type Box = readonly [number, number, number, number];

/** Every frame that the browser draws while something happens, and for a moment after it. */
export async function framesOf(page: Page, act: () => Promise<void>) {
  const frames: string[] = [];
  const browser = await page.context().newCDPSession(page);
  browser.on("Page.screencastFrame", ({ data, sessionId }) => {
    frames.push(data);
    void browser.send("Page.screencastFrameAck", { sessionId });
  });
  await browser.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await page.waitForTimeout(200);
  await act();
  await page.waitForTimeout(700);
  await browser.send("Page.stopScreencast");
  await browser.detach();
  return frames;
}

/** Where some parts of the front door are in each frame: the end of each, measured from the top. */
export async function placesWhile(page: Page, parts: string[], act: () => Promise<void>) {
  // The page may still be gliding from the time before.
  await page.waitForFunction(
    (all) =>
      all.every((part) => {
        const box = document.querySelector(`[data-door="${part}"]`);
        return !box?.getAnimations().some((it) => it.playState === "running");
      }),
    ["sky", "paper"],
  );
  const seen = page.evaluate(
    (all) =>
      new Promise<Record<string, number[]>>((resolve) => {
        const places = Object.fromEntries(all.map((part) => [part, [] as number[]]));
        const end = performance.now() + 2500;
        const look = () => {
          for (const part of all) {
            const box = document.querySelector(`[data-door="${part}"]`)?.getBoundingClientRect();
            if (box) places[part]?.push(box.bottom);
          }
          if (performance.now() < end) requestAnimationFrame(look);
          else resolve(places);
        };
        requestAnimationFrame(look);
      }),
    parts,
  );
  await page.waitForTimeout(200);
  await act();
  return seen;
}

/** Where the things are that may change, with some room for a shadow and a step to the side. */
export const boxesOf = (page: Page, things: string[]) =>
  page.evaluate(
    (all) =>
      all.map((thing) => {
        const box = document.querySelector(thing)?.getBoundingClientRect() ?? new DOMRect();
        const { left, top, right, bottom } = box;
        return [left - 26, top - 6, right + 26, bottom + 8] as const;
      }),
    things,
  );

/** A colour this much lighter or darker, of 255, is rounding. Nobody can see it. */
const ROUNDING = 2;

/** For each frame, how many pixels outside these boxes aren't as they were in the first one. */
export const pixelsThatMoved = (page: Page, frames: string[], boxes: Box[]) =>
  page.evaluate(
    async ([pictures, mayChange, rounding]) => {
      const read = async (picture: string) => {
        const file = await (await fetch(`data:image/png;base64,${picture}`)).blob();
        const drawing = await createImageBitmap(file);
        const paper = new OffscreenCanvas(drawing.width, drawing.height).getContext("2d");
        if (!paper) throw new Error("This browser can't draw");
        paper.drawImage(drawing, 0, 0);
        return paper.getImageData(0, 0, drawing.width, drawing.height);
      };
      const all = await Promise.all(pictures.map(read));
      return all.map(({ data }) => {
        const [first] = all;
        if (!first) return 0;
        const moved = new Set<number>();
        for (let i = 0; i < data.length; i++)
          if (Math.abs(Number(data[i]) - Number(first.data[i])) > rounding) moved.add(i >> 2);
        const isFree = (pixel: number) => {
          const [x, y] = [pixel % first.width, Math.floor(pixel / first.width)];
          return !mayChange.some(([l, t, r, b]) => x >= l && x <= r && y >= t && y <= b);
        };
        return [...moved].filter(isFree).length;
      });
    },
    [frames, boxes, ROUNDING] as const,
  );
