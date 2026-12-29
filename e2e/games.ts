import { expect, type Page } from "@playwright/test";
import { pause } from "./family";

type Item = { id: string; text: string; group: string };
type Pair = { id: string; left: string; right: string };
type Sums = { id: string; ask: string };
type Content =
  | { type: "sort"; groups: { id: string; label: string }[]; items: Item[] }
  | { type: "match"; pairs: Pair[] }
  | { type: "order"; items: (Sums & { cards: string[] })[] }
  | { type: "spot"; items: (Sums & { lines: string[]; wrong: number; fix: string })[] }
  | { type: "quick"; items: (Sums & { choices: string[]; answer: number })[] };
export type Game = {
  id: string;
  title: string;
  year: number;
  shared_with: string[];
  content: Content;
};

/** Give this parent the ten sample games. Only the browser tests' own server can do this. */
export async function giveSamples(page: Page): Promise<Game[]> {
  expect((await page.request.post("/api/test/samples")).status()).toBe(204);
  const list = (await (await page.request.get("/api/games")).json()) as Game[];
  expect(list).toHaveLength(10);
  return Promise.all(
    list.map(async ({ id }) => (await (await page.request.get(`/api/games/${id}`)).json()) as Game),
  );
}

export function gameCalled(games: Game[], title: string): Game {
  const game = games.find((it) => it.title === title);
  if (!game) throw new Error(`There's no sample called ${title}`);
  return game;
}

export const share = async (page: Page, { id }: Game, childIds: string[]) => {
  const now = (await (await page.request.get(`/api/games/${id}`)).json()) as Game;
  const reply = await page.request.put(`/api/games/${id}/shares`, {
    data: { child_ids: childIds, instead_of: now.shared_with },
  });
  expect(reply.status()).toBe(200);
};

/** A game's egg on the parent's home. The shelves have pages, so look through them. */
export async function eggOf(page: Page, title: string) {
  const egg = page.getByRole("link", { name: new RegExp(`^${title}`) }).first();
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await expect(async () => {
    if (await egg.isVisible()) return;
    await page.getByRole("button", { name: "Older" }).first().click({ timeout: 500 });
    await expect(egg).toBeVisible({ timeout: 100 });
  }).toPass({ intervals: [50] });
  return egg;
}

const question = (page: Page) => page.getByRole("heading", { level: 2 });
const finished = (page: Page) => page.getByRole("button", { name: "Play again" });

/* Match, and put in order. */
const progress = (page: Page) => page.getByRole("img", { name: / done$/ });
/** How many questions this round asks: 12 of an older game that has more (GAME-6) */
export async function howManyAsked(page: Page) {
  const words = (await progress(page).getAttribute("aria-label")) ?? "";
  const [, asked] = /^0 of (\d+) done$/.exec(words) ?? [];
  if (!asked) throw new Error(`No new round: ${words}`);
  return Number(asked);
}
/** The words on the halves or the plates that lie there now, without the speakers beside them */
export const wordsIn = (page: Page, list: "Top halves" | "Bottom halves" | "Plates") =>
  page.getByRole("list", { name: list }).locator("[data-half], [data-card]").allTextContents();
export const half = (page: Page, side: "Top" | "Bottom", text: string) =>
  page
    .getByRole("list", { name: `${side} halves` })
    .getByRole("button", { name: text, exact: true });
const plates = (page: Page) => page.getByRole("list", { name: "Plates" }).locator("[data-card]");
export const plate = (page: Page, text: string) =>
  page.getByRole("list", { name: "Plates" }).getByRole("button", { name: text, exact: true });

/** The last move may not be over yet, and two quick taps are one. So try again, as a child would. */
const AGAIN = { intervals: [600], timeout: 15_000 };

/** Tap one half and then the other. They hatch, or they come apart again. */
export async function bringTogether(page: Page, top: string, bottom: string) {
  // The last one is still on its way back.
  await expect(page.locator("[data-half][aria-pressed=true]")).toHaveCount(0);
  await expect(async () => {
    await half(page, "Top", top).click();
    await expect(half(page, "Top", top)).toHaveAttribute("aria-pressed", "true", { timeout: 200 });
  }).toPass(AGAIN);
  // On a long page the other half scrolls to where the first one was. Too soon is a double tap.
  await pause(page);
  await half(page, "Bottom", bottom).click();
}
/** Put the next plate on its back, and wait until it's there. */
export async function putOn(page: Page, text: string) {
  const now = async () =>
    `${(await progress(page).getAttribute("aria-label")) ?? ""} ${String(await page.locator("[data-slot]:not([aria-hidden])").count())}`;
  const before = await now();
  await expect(async () => {
    if ((await now()) === before) await plate(page, text).click();
    expect(await now()).not.toBe(before);
  }).toPass(AGAIN);
}

const stone = (page: Page, line: string) =>
  page.getByRole("list", { name: "Stones" }).getByRole("button", { name: line, exact: true });
/** Tap a stone or a flower. The game may still be busy with the last one, as for a real child. */
const pick = (page: Page, name: string) =>
  page
    .getByRole("button", { name, exact: true })
    .and(page.locator("[aria-disabled=false]"))
    .click();

/** The stones on the screen now: the mistake, a line that's fine, and what's behind the mistake */
export async function stonesNow(page: Page, items: Extract<Content, { type: "spot" }>["items"]) {
  const all = page.getByRole("list", { name: "Stones" }).locator("[data-stone]");
  const shown = await all.evaluateAll((stones) => stones.map((it) => it.ariaLabel).join("|"));
  const item = items.find(({ lines }) => lines.join("|") === shown);
  const mistake = item?.lines[item.wrong];
  const fine = item?.lines.find((line) => line !== mistake);
  if (!item || !mistake || !fine) throw new Error(`No item has these stones: ${shown}`);
  return { mistake, fine, fix: item.fix };
}

/** What's asked now, with the right flower and a wrong one */
export async function flowersNow(page: Page, items: Extract<Content, { type: "quick" }>["items"]) {
  const ask = (await question(page).textContent()) ?? "";
  const item = items.find((it) => it.ask === ask);
  const right = item?.choices[item.answer];
  const wrong = item?.choices.find((choice) => choice !== right);
  if (!right || !wrong) throw new Error(`No such item: ${ask}`);
  return { ask, right, wrong };
}

/** Play a game from its start to its finish, with a few wrong moves. Works for a parent too. */
export async function playThrough(page: Page, { content }: Game, mistakes = 0) {
  await pause(page); // Play can lie where the egg was that led here.
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await pause(page);
  const asks = await howManyAsked(page);
  let wrongLeft = mistakes;
  switch (content.type) {
    case "sort":
      for (let i = 0; i < asks; i++) {
        const asked = await question(page).textContent();
        const item = content.items.find(({ text }) => text === asked);
        const [right] = content.groups.filter(({ id }) => id === item?.group);
        const [wrong] = content.groups.filter(({ id }) => id !== item?.group);
        if (!right || !wrong) throw new Error(`No such item: ${String(asked)}`);
        const nest = (label: string) => page.getByRole("button", { name: label, exact: true });
        await pause(page); // A tap that comes with a new question was meant for something else.
        if (wrongLeft-- > 0) {
          await nest(wrong.label).click();
          await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
          await pause(page); // The egg hops back first.
        }
        await nest(right.label).click();
        await expect(question(page)).not.toHaveText(asked ?? "");
      }
      break;
    case "match":
      for (let left = asks; left > 0; left--) {
        const [tops, bottoms] = [
          await wordsIn(page, "Top halves"),
          await wordsIn(page, "Bottom halves"),
        ];
        const pair = content.pairs.find(
          // 1/2 can be there twice: once with 0.5, and later with 50%.
          (it) => tops.includes(it.left) && bottoms.includes(it.right),
        );
        const wrong = bottoms.find((text) => text !== pair?.right);
        if (!pair) throw new Error(`No such pair among ${tops.join()}`);
        if (wrong && wrongLeft-- > 0) {
          await bringTogether(page, pair.left, wrong);
          await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
        }
        await bringTogether(page, pair.left, pair.right);
        await expect(half(page, "Top", pair.left)).toBeHidden();
      }
      break;
    case "order":
      for (let done = 0; done < asks; done++) {
        await expect(progress(page)).toHaveAccessibleName(new RegExp(`^${String(done)} of`));
        await expect(plates(page).first()).toBeVisible();
        const [asked, lying] = [await question(page).textContent(), await wordsIn(page, "Plates")];
        const item = content.items.find(
          ({ ask, cards }) => ask === asked && cards.toSorted().join() === lying.toSorted().join(),
        );
        if (!item) throw new Error(`No such row: ${String(asked)} ${lying.join()}`);
        if (wrongLeft-- > 0) {
          // With less movement this row is there at once, right where the last tap was.
          await pause(page);
          await plate(page, item.cards.at(-1) ?? "").click();
          await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
        }
        for (const card of item.cards) await putOn(page, card);
      }
      break;
    case "spot":
      for (let i = 0; i < asks; i++) {
        const { mistake, fine, fix } = await stonesNow(page, content.items);
        await pause(page); // A tap in the same place right after the last one is a double tap.
        if (wrongLeft-- > 0) {
          await pick(page, fine);
          await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
        }
        await pick(page, mistake);
        await expect(stone(page, fix)).toBeVisible();
        // The right line stays until it's read. Someone who reads fast taps to go on.
        await page.waitForTimeout(700);
        if (i < asks - 1) await pick(page, fix);
        await expect(stone(page, fix)).toHaveCount(0);
      }
      break;
    case "quick":
      for (let i = 0; i < asks; i++) {
        const { ask, right, wrong } = await flowersNow(page, content.items);
        await pause(page);
        if (wrongLeft-- > 0) {
          await pick(page, wrong);
          await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
        }
        await pick(page, right);
        await expect(question(page)).not.toHaveText(ask);
      }
  }
  await expect(finished(page)).toBeVisible();
}
