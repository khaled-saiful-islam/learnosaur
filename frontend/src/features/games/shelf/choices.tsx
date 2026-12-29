import type { ReactNode } from "react";
import { Nickname } from "../../children/ChildNest";
import type { FamilyChild } from "../../children/useChildren";
import type { ParentsGame } from "../games";
import type { Change } from "../useShares";

/** Somewhere a game could be, but isn't now */
export type Choice = { key: string; says: ReactNode; who: FamilyChild[]; change: Change };

/** Everywhere it isn't now: in one nest, in the other, in both, or in none. */
export function choicesFor(
  game: Pick<ParentsGame, "shared_with">,
  family: FamilyChild[],
): Choice[] {
  const inside = family.filter(({ id }) => game.shared_with.includes(id));
  const isInBoth = inside.length > 1;
  const nests = family
    .filter((child) => isInBoth || !inside.includes(child))
    .map((child) => ({
      key: child.id,
      says: (
        <>
          {isInBoth && "Only "}
          <Nickname>{child.nickname}</Nickname>'s nest
        </>
      ),
      who: [child],
      // Whoever has it now doesn't keep it: that would be both.
      change: {
        ...(!isInBoth && { put: [child] }),
        ...(inside.length > 0 && { take: inside.filter((it) => it !== child) }),
      },
    }));
  return [
    ...nests,
    ...(family.length > 1 && !isInBoth
      ? [{ key: "both", says: "Both nests", who: family, change: { put: family } }]
      : []),
    ...(inside.length > 0
      ? [{ key: "out", says: "Take it out", who: [], change: { take: inside } }]
      : []),
  ];
}
