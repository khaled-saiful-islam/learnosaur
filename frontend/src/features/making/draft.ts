import { useCallback, useEffect, useState } from "react";
import { newId } from "../../api/newId";
import type { FamilyChild } from "../children/useChildren";
import type { OpenGame } from "../games/games";
import type { GoalInAddress } from "./address";
import type { Ask } from "./builds";

/** What the parent has chosen and written so far. */
export type Draft = Ask;

export type MakingWork = ReturnType<typeof useDraft>;

/** The game that this one started from (MAKE-13) */
export type Again = {
  title: string;
  year: number;
};

/** A build that was asked for */
export type Sent = {
  id: string;
  /** Who it's for */ childId: string;
  /** The server has it. Until we know that, its reply may have been lost. */ hasArrived: boolean;
  /** They know how it ended. */ isTold: boolean;
};

type Work = {
  draft: Draft;
  again: Again | null;
  /** What they were writing here before, for another game */ before: string | null;
  /** The last one, until its game is ready */ sent: Sent | null;
};
/** With the child whose page was open last */
type Kept = { childId: string; work: Work };

const KEY = "learnosaur-making-3";

const START = { subject: "maths", level: "medium", type: null, goals: [], prompt: "" } as const;
const newDraft = ({ year }: FamilyChild): Draft => ({
  ...START,
  goals: [],
  year,
  id: newId(),
});

const NOTHING_BEFORE = { again: null, before: null } as const;

const isSent = ({ draft, sent }: Work) => sent?.id === draft.id;
/** Words that nobody has made a game from. They mustn't get lost. */
const unsentWords = (work: Work) => (isSent(work) ? "" : work.draft.prompt.trim());

/** Only this tab has it, and only until it's closed. A browser may refuse to keep anything. */
function readKept(): Kept | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Kept | null;
  } catch {
    return null;
  }
}
function keep(kept: Kept) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Then a reload starts with an empty page, and everything else works.
  }
}

/** What was asked for last in this tab, if nobody knows yet how it ended. */
export function onItsWay(family: string[]): Sent | null {
  const sent = readKept()?.work.sent;
  // Another family may have used this tab before.
  return sent && !sent.isTold && family.includes(sent.childId) ? sent : null;
}

/** The server has this one, also if the parent has left the page where they asked for it. */
function keepArrival(id: string) {
  const kept = readKept();
  if (!kept?.work.sent || kept.work.sent.id !== id) return;
  keep({ ...kept, work: { ...kept.work, sent: arrived(kept.work.sent) } });
}
const arrived = (sent: Sent): Sent => ({ ...sent, hasArrived: true });

/** What was kept, unless another family used this tab before. */
function readOurs(family: FamilyChild[]) {
  const kept = readKept();
  return kept && family.some(({ id }) => id === kept.childId) ? kept.work : null;
}

/**
 * Fill the page Make a game with what's in this game, so they can change it and get another one.
 * Goals belong to a year, so for a child in another year they stay behind.
 */
export function startFrom(game: OpenGame, child: FamilyChild, family: FamilyChild[]) {
  const { title, year, subject, level, type, goals = [], prompt } = game;
  const ours = readOurs(family);
  const unsent = ours ? unsentWords(ours) : "";
  const draft = {
    ...newDraft(child),
    subject,
    level,
    type,
    goals: child.year === year ? goals.map(({ code }) => code) : [],
    prompt: prompt ?? "",
  };
  const before = unsent && unsent !== prompt ? unsent : null;
  // Another game may be on its way.
  const sent = ours?.sent ?? null;
  keep({ childId: child.id, work: { draft, again: { title, year }, before, sent } });
}

/**
 * Fill the page with this one goal. If it's there already, they go on with what they were writing
 * for it. That also makes it safe to do twice.
 */
function withGoal(old: Work, child: FamilyChild, { subject, code }: GoalInAddress): Work {
  const [first, ...more] = old.draft.goals;
  const isThere = first === code && more.length === 0 && old.draft.subject === subject;
  if (isThere && !isSent(old)) return old;
  return {
    draft: { ...newDraft(child), subject, goals: [code] },
    again: null,
    before: unsentWords(old) || old.before,
    sent: old.sent,
  };
}

/**
 * What the parent wrote stays through a reload, a wrong turn, and a build that didn't work. The
 * draft's ID belongs to exactly these words, so pressing twice, or in a copy of this tab, asks for
 * the same game. After any change it's another game, with another ID.
 */
export function useDraft(child: FamilyChild, family: FamilyChild[]) {
  const [work, setWork] = useState<Work>(
    () => readOurs(family) ?? { draft: newDraft(child), ...NOTHING_BEFORE, sent: null },
  );
  const { draft, sent, again, before } = work;
  if (draft.year !== child.year) {
    // Another year has other goals, and it's another game.
    setWork({ ...work, draft: { ...draft, year: child.year, goals: [], id: newId() } });
  } else if (sent?.id === draft.id && sent.childId !== child.id) {
    // The same words for another child are another game too.
    setWork({ ...work, draft: { ...draft, id: newId() } });
  }

  useEffect(() => {
    keep({ childId: child.id, work });
  }, [child.id, work]);

  return {
    draft,
    sent,
    again,
    before,
    startWith: useCallback(
      (goal: GoalInAddress) => {
        setWork((old) => withGoal(old, child, goal));
      },
      [child],
    ),
    change: useCallback((part: Partial<Omit<Draft, "id" | "year">>) => {
      setWork((old) => ({ ...old, draft: { ...old.draft, ...part, id: newId() } }));
    }, []),
    /** The same words, for another try after one that didn't work. Says the new ID. */
    renew: () => {
      const renewed = { ...draft, id: newId() };
      setWork({ ...work, draft: renewed });
      return renewed;
    },
    setSent: useCallback((next: Sent | null) => {
      setWork((old) => ({ ...old, sent: next }));
    }, []),
    setArrived: useCallback((id: string) => {
      keepArrival(id);
      setWork((old) =>
        old.sent?.id === id && !old.sent.hasArrived ? { ...old, sent: arrived(old.sent) } : old,
      );
    }, []),
    setTold: useCallback(() => {
      setWork((old) =>
        old.sent && !old.sent.isTold ? { ...old, sent: { ...old.sent, isTold: true } } : old,
      );
    }, []),
    /** Their game is ready. The next one starts empty, unless they've written it already. */
    startOver: useCallback(() => {
      setWork((old) => ({
        ...(old.draft.id === old.sent?.id ? { draft: newDraft(child), ...NOTHING_BEFORE } : old),
        sent: null,
      }));
    }, [child]),
  };
}
