import { useCallback, useEffect, useState } from "react";
import { newId } from "../../api/newId";
import type { FamilyChild } from "../children/useChildren";
import type { Subject } from "../games/content";
import { FIRST_SUBJECT, type OpenGame } from "../games/games";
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
  /** For its egg. Work that a tab kept earlier doesn't have this. */ subject?: Subject;
};

type Work = {
  draft: Draft;
  again: Again | null;
  /** Their own words, from before something else took their place in the box */
  before: string | null;
  /** The words we put there last. Work that a tab kept earlier doesn't have this. */
  suggested?: string | null;
  /** The last one, until its game is ready */ sent: Sent | null;
  /** Asked for before that one, while nobody knows yet how they ended */ earlier: Sent[];
};
/**
 * What was written for one child. Each has their own, and a page only ever reads the one of the
 * child it's for: what a parent writes for one must never turn up for the other.
 */
type Kept = { childId: string; work: Work };

const KEY = "learnosaur-making-4";

const START = {
  subject: FIRST_SUBJECT,
  level: "medium",
  type: null,
  goals: [],
  prompt: "",
} as const;
const newDraft = ({ year }: FamilyChild): Draft => ({
  ...START,
  goals: [],
  year,
  id: newId(),
});

const NOTHING_BEFORE = { again: null, before: null, suggested: null } as const;
const NOTHING_SENT = { sent: null, earlier: [] };

const isSent = ({ draft, sent }: Work) => sent?.id === draft.id;
/** Words that nobody has made a game from. They mustn't get lost. */
const unsentWords = (work: Work) => (isSent(work) ? "" : work.draft.prompt.trim());
/** We suggested what's in the box, and they haven't changed it. A space more is no change. */
const isOurs = ({ draft, suggested }: Work) =>
  suggested != null && draft.prompt.trim() === suggested.trim();
const wordsIn = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** We suggested it, and most of our words are still in it. */
function isMostlyOurs({ draft, suggested }: Work) {
  const ours = wordsIn(suggested ?? "");
  const now = new Set(wordsIn(draft.prompt));
  return ours.length > 0 && 2 * ours.filter((word) => now.has(word)).length >= ours.length;
}
/**
 * What they'd want back if something else is put in the box: what they wrote themselves. A
 * suggestion they changed is theirs too, but only if there's nothing that's all their own.
 */
function ownWords(work: Work) {
  if (isOurs(work) || (work.before && isMostlyOurs(work))) return work.before || null;
  return unsentWords(work) || work.before || null;
}

/**
 * One for each child, the page that was open last first. Only this tab has them, and only until
 * it's closed. A browser may refuse to keep anything.
 */
function readKept(): Kept[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as Kept[];
  } catch {
    return [];
  }
}
function keepAll(all: Kept[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Then a reload starts with an empty page, and everything else works.
  }
}

/** Another family may have used this tab before. */
const readOurs = (family: FamilyChild[]) =>
  readKept().filter(({ childId }) => family.some(({ id }) => id === childId));
const readFor = (child: FamilyChild) =>
  readKept().find(({ childId }) => childId === child.id)?.work ?? null;
function keepFor(child: FamilyChild, work: Work, family: FamilyChild[]) {
  const others = readOurs(family).filter(({ childId }) => childId !== child.id);
  keepAll([{ childId: child.id, work }, ...others]);
}

const allSent = ({ sent, earlier }: Work) => (sent ? [sent, ...earlier] : earlier);

/**
 * What was asked for in this tab, if nobody knows yet how it ended. It starts with the child whose
 * page was open last, and for each child the newest comes first.
 */
export const onTheirWay = (family: FamilyChild[]): Sent[] =>
  readOurs(family)
    .flatMap(({ work }) => allSent(work))
    .filter(({ isTold }) => !isTold);

/** The server has this one, also if the parent has left the page where they asked for it. */
function keepArrival(id: string) {
  keepAll(readKept().map((kept) => ({ ...kept, work: withArrival(kept.work, id) })));
}
function withArrival(work: Work, id: string): Work {
  if (!allSent(work).some((each) => each.id === id && !each.hasArrived)) return work;
  const arrive = (each: Sent) => (each.id === id ? { ...each, hasArrived: true } : each);
  return { ...work, sent: work.sent && arrive(work.sent), earlier: work.earlier.map(arrive) };
}

const without = (id: string, some: Sent[]) => some.filter((each) => each.id !== id);

/** They know how this one ended. */
function withTold(work: Work, id: string): Work {
  if (work.sent?.id === id)
    return work.sent.isTold ? work : { ...work, sent: { ...work.sent, isTold: true } };
  return work.earlier.some((each) => each.id === id)
    ? { ...work, earlier: without(id, work.earlier) }
    : work;
}

/**
 * Fill the page Make a game with what's in this game, so they can change it and get another one.
 * Goals belong to a year, so for a child in another year they stay behind.
 */
export function startFrom(game: OpenGame, child: FamilyChild, family: FamilyChild[]) {
  const { title, year, subject, level, type, goals = [], prompt } = game;
  const theirs = readFor(child);
  const own = theirs && ownWords(theirs);
  const draft = {
    ...newDraft(child),
    subject,
    level,
    type,
    goals: child.year === year ? goals.map(({ code }) => code) : [],
    prompt: prompt ?? "",
  };
  const before = own === prompt ? null : own;
  // Other games may be on their way.
  const { sent, earlier } = theirs ?? NOTHING_SENT;
  keepFor(child, { draft, again: { title, year }, before, sent, earlier }, family);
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
    ...old,
    draft: { ...newDraft(child), subject, goals: [code] },
    again: null,
    before: ownWords(old),
    suggested: null,
  };
}

/** Put words of ours in the box. If theirs were there, they can have them back. */
function withOurs(old: Work, ours: { prompt: string; goals?: string[] }): Work {
  const { draft, before } = old;
  const isTheirs = draft.prompt.trim() !== "" && !isOurs(old) && !(before && isMostlyOurs(old));
  return {
    ...old,
    draft: { ...draft, ...ours, id: newId() },
    before: isTheirs ? draft.prompt : (before ?? ""),
    suggested: ours.prompt,
  };
}

const withOwnBack = (old: Work): Work => ({
  ...old,
  draft: { ...old.draft, prompt: old.before ?? "", id: newId() },
  before: null,
  suggested: null,
});

/** Goals belong to a subject, and so do words of ours. What they wrote or changed stays. */
function withSubject(old: Work, subject: Subject): Work {
  if (subject === old.draft.subject) return old;
  const next = isOurs(old) ? withOwnBack(old) : old;
  return {
    ...next,
    draft: { ...next.draft, subject, goals: [], id: newId() },
    suggested: null,
  };
}

/**
 * What the parent wrote stays through a reload, a wrong turn, and a build that didn't work. The
 * draft's ID belongs to exactly these words, so pressing twice, or in a copy of this tab, asks for
 * the same game. After any change it's another game, with another ID.
 *
 * It's for one child as long as the page is open. For another child, open the page anew.
 */
export function useDraft(child: FamilyChild, family: FamilyChild[]) {
  const [work, setWork] = useState<Work>(
    () => readFor(child) ?? { draft: newDraft(child), ...NOTHING_BEFORE, ...NOTHING_SENT },
  );
  const { draft, sent, again, before } = work;
  if (draft.year !== child.year) {
    // Another year has other goals, and it's another game.
    setWork({ ...work, draft: { ...draft, year: child.year, goals: [], id: newId() } });
  }

  useEffect(() => {
    keepFor(child, work, family);
  }, [child, work, family]);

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
    change: useCallback((part: Partial<Omit<Draft, "id" | "year" | "subject">>) => {
      setWork((old) => ({ ...old, draft: { ...old.draft, ...part, id: newId() } }));
    }, []),
    chooseSubject: (subject: Subject) => {
      setWork((old) => withSubject(old, subject));
    },
    suggest: (ours: { prompt: string; goals?: string[] }) => {
      setWork((old) => withOurs(old, ours));
    },
    putBack: () => {
      setWork(withOwnBack);
    },
    /** The same words, for another try after one that didn't work. Says the new ID. */
    renew: () => {
      const renewed = { ...draft, id: newId() };
      setWork({ ...work, draft: renewed });
      return renewed;
    },
    /** This one is asked for now. What was asked for before it may still be on its way. */
    addSent: useCallback((next: Sent) => {
      setWork((old) => ({
        ...old,
        sent: next,
        earlier: without(next.id, allSent(old)).filter(({ isTold }) => !isTold),
      }));
    }, []),
    /** The server said no, so it's as it was before. */
    takeBack: useCallback((id: string, last: Sent | null) => {
      setWork((old) => ({
        ...old,
        sent: last?.id === id ? null : last,
        earlier: last ? without(last.id, old.earlier) : old.earlier,
      }));
    }, []),
    setArrived: useCallback((id: string) => {
      keepArrival(id);
      setWork((old) => withArrival(old, id));
    }, []),
    setTold: useCallback((id: string) => {
      setWork((old) => withTold(old, id));
    }, []),
    /** This game is ready. The next one starts empty, unless they've written it already. */
    setReady: useCallback(
      (id: string) => {
        setWork((old) => {
          if (old.sent?.id !== id) return withTold(old, id);
          const next = isSent(old) ? { draft: newDraft(child), ...NOTHING_BEFORE } : {};
          return { ...old, ...next, sent: null };
        });
      },
      [child],
    ),
  };
}
