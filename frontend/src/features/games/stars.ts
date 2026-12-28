/** How many tries each item took. 1 is right first time. */
export type Tries = Record<string, number>;

export const countRight = (tries: Tries) =>
  Object.values(tries).filter((count) => count === 1).length;

/**
 * The owner's rule: 3 for everything right first time, 2 for at least 6 in 10, 1 for finishing.
 * The server has the same rule, and its number is the one that counts.
 */
export function starsFor(tries: Tries): number {
  const items = Object.keys(tries).length;
  const right = countRight(tries);
  if (right === items) return 3;
  return right * 10 >= items * 6 ? 2 : 1;
}
