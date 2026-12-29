import { expect, type Page } from "@playwright/test";

type Look = {
  games?: number;
  nickname?: string;
  avatar?: string;
  /** The stars of each game in turn. `null` is a new one. */ stars?: (number | null)[];
  /** The name of the first game */ title?: string;
};

const SUBJECTS = ["maths", "english", "science", "computing", "humanities"];
const LEVELS = ["easy", "medium", "advanced"];
/** As long as they usually are, and some longer ones */
const TITLES = [
  "Times table twins",
  "Little nest, big nest",
  "Rounding nests",
  "Which word fits?",
  "Hop, hop, hop",
  "Money at the market",
  "Fraction flowers",
];

/**
 * Open a child's valley with this many games. The page is the real one. Only what the server says
 * is made up, because a family would need an evening to win all those stars.
 */
export async function openValley(page: Page, look: Look = {}) {
  const { games: count = 7, nickname = "Aina", avatar = "trike", stars = [null, 2, 3, 1] } = look;
  const titles = [look.title ?? TITLES[0], ...TITLES.slice(1)];
  const games = Array.from({ length: count }, (_, i) => {
    const best_stars = stars[i % stars.length] ?? null;
    return {
      id: `game-${String(i)}`,
      title: titles[i % titles.length],
      type: "sort",
      subject: SUBJECTS[i % SUBJECTS.length],
      level: LEVELS[i % LEVELS.length],
      is_new: best_stars === null,
      best_stars,
    };
  }).toSorted((a, b) => Number(b.is_new) - Number(a.is_new));
  await page.route("**/api/me", (route) =>
    route.fulfill({ json: { role: "child", child: { id: "a1", nickname, avatar } } }),
  );
  await page.route("**/api/child/home", (route) =>
    route.fulfill({ json: { nickname, avatar, games } }),
  );
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: `Hi ${nickname}!` })).toBeVisible();
  return games;
}

export const nextGame = (page: Page) => page.getByTestId("next-game").getByRole("button");
export const onThePath = (page: Page) => page.getByRole("listitem").getByRole("button");
export const moreGames = (page: Page) => page.getByRole("button", { name: "More games" });
