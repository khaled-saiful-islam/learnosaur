import { expect, type Page } from "@playwright/test";

type Item = { id: string; text: string; group: string };
type Pair = { id: string; left: string; right: string };
type Sums = { id: string; ask: string };
type Content =
  | { type: "sort"; groups: { id: string; label: string }[]; items: Item[] }
  | { type: "match"; pairs: Pair[] }
  | { type: "order"; items: (Sums & { cards: string[] })[] }
  | { type: "spot"; items: (Sums & { lines: string[]; wrong: number })[] }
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

const question = (page: Page) => page.getByRole("heading", { level: 2 });
const finished = (page: Page) => page.getByRole("button", { name: "Play again" });

/** Play a game from its start to its finish, with a few wrong moves. Works for a parent too. */
export async function playThrough(page: Page, { content }: Game, mistakes = 0) {
  await page.getByRole("button", { name: "Play", exact: true }).click();
  let wrongLeft = mistakes;
  switch (content.type) {
    case "sort":
      for (let i = 0; i < content.items.length; i++) {
        const asked = await question(page).textContent();
        const item = content.items.find(({ text }) => text === asked);
        const [right] = content.groups.filter(({ id }) => id === item?.group);
        const [wrong] = content.groups.filter(({ id }) => id !== item?.group);
        if (!right || !wrong) throw new Error(`No such item: ${String(asked)}`);
        const nest = (label: string) => page.getByRole("button", { name: label, exact: true });
        if (wrongLeft-- > 0) {
          await nest(wrong.label).click();
          await expect(page.getByText("Not quite. Have another look.")).toBeVisible();
        }
        await nest(right.label).click();
        await expect(question(page)).not.toHaveText(asked ?? "");
      }
      break;
    default:
      throw new Error(`Nobody has written how to play "${content.type}" yet`);
  }
  await expect(finished(page)).toBeVisible();
}
