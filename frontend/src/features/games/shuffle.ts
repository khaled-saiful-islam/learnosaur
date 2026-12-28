const isSame = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((it, i) => it === b[i]);

/**
 * The same things in another order, and never the order they shouldn't be in: last time's, or the
 * right one when a child has to find it.
 */
export function shuffled<T>(list: readonly T[], notLike: readonly T[] = []): T[] {
  const mixed = list.reduce<T[]>((done, it, i) => {
    const at = Math.floor(Math.random() * (i + 1));
    return done.toSpliced(at, 0, it);
  }, []);
  // Moving everything up by one always gives another order, so there's no need to try again.
  return isSame(mixed, notLike) ? [...mixed.slice(1), ...mixed.slice(0, 1)] : mixed;
}

/** The items, in the order of this round. */
export const inOrder = <T extends { id: string }>(items: readonly T[], order: readonly string[]) =>
  order.flatMap((id) => items.filter((item) => item.id === id));
