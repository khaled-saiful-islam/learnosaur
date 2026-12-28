import { useState, type ReactNode } from "react";
import { api, ApiError } from "../../api/client";
import { useSave } from "../../api/useSave";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import type { OpenGame, ParentsGame } from "./games";

/** Put it in these nests, or take it out of them. */
export type Change = { put: FamilyChild[] } | { take: FamilyChild };

/** The other parent can be faster this many times before we say so. */
const MOST_TRIES = 3;

/** Sharing one game with the family's children, and what the parent should know first. */
export function useShares(
  game: OpenGame,
  family: FamilyChild[],
  onSaved: (game: OpenGame) => void,
) {
  const { problem, save, forget } = useSave();
  const [asking, setAsking] = useState<Change | null>(null);
  const [message, setMessage] = useState<ReactNode>(null);
  const path = `/api/games/${encodeURIComponent(game.id)}`;

  /** The server refuses if someone else has changed it since `now`. Then look again, and go on. */
  async function put(change: Change, now: OpenGame, isAgreed: boolean, tries = 1): Promise<void> {
    try {
      const json = { child_ids: afterwards(change, now), instead_of: now.shared_with };
      const saved = await api<ParentsGame>(`${path}/shares`, { method: "PUT", json });
      onSaved({ ...now, ...saved });
    } catch (error) {
      const isLate = error instanceof ApiError && error.status === 409;
      if (!isLate || tries === MOST_TRIES) throw error;
      const latest = await api<OpenGame>(path);
      onSaved(latest);
      if (isAgreed || !needsWarning(change, latest, family))
        return put(change, latest, isAgreed, tries + 1);
      setAsking(change);
      return;
    }
    setAsking(null);
    setMessage(whatHappened(game.title, change));
  }

  return {
    has: ({ id }: FamilyChild) => game.shared_with.includes(id),
    asking,
    message,
    problem,
    /** Taking out always asks first. Putting in asks only when their years differ (SHARE-5). */
    start: (change: Change) => {
      setMessage(null);
      forget();
      if ("take" in change || needsWarning(change, game, family)) setAsking(change);
      else void save(() => put(change, game, false));
    },
    goAhead: () => {
      if (asking) void save(() => put(asking, game, true));
    },
    cancel: () => {
      setAsking(null);
      forget();
    },
  };
}

/** Who has the game after this change. Everyone else keeps what they had. */
const afterwards = (change: Change, { shared_with }: OpenGame) =>
  "put" in change
    ? [...new Set([...shared_with, ...change.put.map(({ id }) => id)])]
    : shared_with.filter((id) => id !== change.take.id);

/** Children in different years would get the same game, and they didn't already (SHARE-5). */
function needsWarning(change: Change, game: OpenGame, family: FamilyChild[]) {
  const after = afterwards(change, game);
  const years = family.filter(({ id }) => after.includes(id)).map(({ year }) => year);
  return "put" in change && after.length > game.shared_with.length && new Set(years).size > 1;
}

function whatHappened(title: string, change: Change) {
  if ("take" in change)
    return (
      <>
        {title} is out of <Nickname>{change.take.nickname}</Nickname>'s nest.
      </>
    );
  const [child, other] = change.put;
  if (other || !child) return `${title} is in both nests.`;
  return (
    <>
      {title} is in <Nickname>{child.nickname}</Nickname>'s nest.
    </>
  );
}
