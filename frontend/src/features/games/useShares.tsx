import { useState } from "react";
import { api, ApiError } from "../../api/client";
import { useSave } from "../../api/useSave";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import type { OpenGame, ParentsGame } from "./games";

/** Put it in these nests, take it out of those, or both at once: then it moves. */
export type Change = { put?: FamilyChild[]; take?: FamilyChild[] };

/** The other parent can be faster this many times before we say so. */
const MOST_TRIES = 3;

type How = {
  /** Ask first. If nobody says, only their years decide (SHARE-5). */ asks?: boolean;
  /** They know about the years, so don't ask even if someone else has changed it meanwhile. */
  isAgreed?: boolean;
};
type Asking<T> = { game: T; change: Change };
/** What was saved, and what undoes it */
export type Done = { id: string; title: string; change: Change; undo: Change };

/** Sharing any of a parent's games, one at a time, and what the parent should know first. */
export function useSharing<T extends ParentsGame>(
  family: FamilyChild[],
  onSaved: (game: T) => void,
) {
  const { problem, save, forget } = useSave();
  const [asking, setAsking] = useState<Asking<T> | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  /** The server refuses if someone else has changed it since `now`. Then look again, and go on. */
  async function put(change: Change, now: T, isAgreed: boolean, tries = 1): Promise<void> {
    const path = `/api/games/${encodeURIComponent(now.id)}`;
    try {
      const json = { child_ids: afterwards(change, now), instead_of: now.shared_with };
      const saved = await api<ParentsGame>(`${path}/shares`, { method: "PUT", json });
      onSaved({ ...now, ...saved });
    } catch (error) {
      const isLate = error instanceof ApiError && error.status === 409;
      if (!isLate || tries === MOST_TRIES) throw error;
      const latest = await api<T>(path);
      onSaved(latest);
      if (isAgreed || !needsWarning(change, latest, family))
        return put(change, latest, isAgreed, tries + 1);
      setAsking({ game: latest, change });
      return;
    }
    setAsking(null);
    setDone({ id: now.id, title: now.title, change, undo: undoing(change, now) });
  }

  const startOver = () => {
    setDone(null);
    forget();
  };
  return {
    asking,
    done,
    problem,
    /** Says when it's over: saved, failed, or waiting for an answer. */
    start: async (game: T, change: Change, { asks, isAgreed = false }: How = {}) => {
      startOver();
      setAsking(null);
      if (asks ?? (!isAgreed && needsWarning(change, game, family))) setAsking({ game, change });
      else await save(() => put(change, game, isAgreed));
    },
    goAhead: async () => {
      if (asking) await save(() => put(asking.change, asking.game, true));
    },
    cancel: () => {
      setAsking(null);
      forget();
    },
    /** What happened is old news. */ startOver,
  };
}

/** Sharing the one game whose page is open */
export function useShares(
  game: OpenGame,
  family: FamilyChild[],
  onSaved: (game: OpenGame) => void,
) {
  const { asking, done, problem, start, goAhead, cancel } = useSharing(family, onSaved);
  return {
    has: ({ id }: FamilyChild) => game.shared_with.includes(id),
    asking: asking?.change ?? null,
    /** The same one for as long as it's the same news */ about: (problem ?? done) as object | null,
    message: done && whatHappened(done.title, done.change),
    problem,
    /** Taking out always asks first here. Putting in asks only when their years differ (SHARE-5). */
    start: (change: Change) => {
      void start(game, change, change.take ? { asks: true } : {});
    },
    goAhead: () => {
      void goAhead();
    },
    cancel,
  };
}

type Shared = Pick<ParentsGame, "shared_with">;

/** Who has the game after this change. Everyone else keeps what they had. */
export function afterwards({ put = [], take = [] }: Change, { shared_with }: Shared) {
  const all = new Set([...shared_with, ...put.map(({ id }) => id)]);
  return [...all].filter((it) => !take.some(({ id }) => id === it));
}

/** Only what this change really did: whoever had the game before keeps it. */
const undoing = ({ put = [], take = [] }: Change, { shared_with }: Shared): Change => ({
  put: take.filter(({ id }) => shared_with.includes(id)),
  take: put.filter(({ id }) => !shared_with.includes(id)),
});

/** Children in different years would get the same game, and they didn't already (SHARE-5). */
export function needsWarning(change: Change, game: Shared, family: FamilyChild[]) {
  const after = afterwards(change, game);
  const years = family.filter(({ id }) => after.includes(id)).map(({ year }) => year);
  return after.length > game.shared_with.length && new Set(years).size > 1;
}

export function whatHappened(title: string, { put = [], take = [] }: Change) {
  const whose = ([child, other]: FamilyChild[]) =>
    other || !child ? (
      "both"
    ) : (
      <>
        <Nickname>{child.nickname}</Nickname>'s
      </>
    );
  const nests = (children: FamilyChild[]) => (children.length > 1 ? "nests" : "nest");
  if (put.length === 0)
    return (
      <>
        {title} is out of {whose(take)} {nests(take)}.
      </>
    );
  return (
    <>
      {title} is in {whose(put)} {nests(put)}
      {take.length > 0 && <>, and out of {whose(take)}</>}.
    </>
  );
}
