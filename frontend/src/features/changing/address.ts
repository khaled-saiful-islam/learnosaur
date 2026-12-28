/** Where a parent changes one question of a game (SHARE-4). */
export const changeAt = (gameId: string, itemId: string) => `/game/change#${gameId}/${itemId}`;

/** The game's own page. With a question it opens there, for whoever comes back from changing it. */
export const gameAt = (gameId: string, itemId?: string) =>
  `/game#${itemId ? `${gameId}/${itemId}` : gameId}`;

export function readStep(step: string) {
  const [gameId = "", itemId = ""] = step.split("/");
  return { gameId, itemId };
}
