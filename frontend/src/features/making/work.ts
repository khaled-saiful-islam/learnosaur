import { newId } from "../../api/newId";
import type { FamilyChild } from "../children/useChildren";
import type { Level, Subject } from "../games/content";
import { FIRST_SUBJECT } from "../games/games";
import type { GoalInAddress } from "./address";
import type { Ask } from "./builds";

/**
 * What's on the page Make a game, and every step from one state of it to the next. Nothing is kept
 * or drawn here: `kept.ts` and `draft.ts` do that.
 */

/** What the parent has chosen and written so far. */
export type Draft = Ask;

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
  /** What they wrote for it. They need it back if it doesn't work. */ words?: string | null;
};

/** An idea of ours for a game, as it was in the box */
type Idea = {
  prompt: string;
  goals: string[];
  suggested: string | null;
  found: string[] | null;
  level?: Level | null;
};

export type Work = {
  draft: Draft;
  again: Again | null;
  /** Their own words, from before something else took their place in the box */
  before: string | null;
  /** More of their own words, from before those, newest first. Kept work may not have this. */
  older?: string[];
  /** The words we put there last. Work that a tab kept earlier doesn't have this. */
  suggested?: string | null;
  /** The level that our idea was written for */ level?: Level | null;
  /** The goals we chose for an idea, because they had picked none */ found?: string[] | null;
  /** The idea that was in the box before this one, or after it if they went one back */
  other?: (Idea & { isNewer: boolean }) | null;
  /** The last one, until its game is ready */ sent: Sent | null;
  /** Asked for before that one, while nobody knows yet how they ended */ earlier: Sent[];
};
export const START = {
  subject: FIRST_SUBJECT,
  level: "medium",
  type: null,
  goals: [],
  prompt: "",
} as const;
export const newDraft = ({ year }: FamilyChild): Draft => ({
  ...START,
  goals: [],
  year,
  id: newId(),
});

const NO_IDEA = { suggested: null, level: null, found: null, other: null } as const;
export const NOTHING_BEFORE: Omit<Work, "draft" | "sent" | "earlier"> = {
  again: null,
  before: null,
  older: [],
  ...NO_IDEA,
};
export const NOTHING_SENT = { sent: null, earlier: [] };

/** It's being made, as far as they know. One that didn't work is as if it was never sent. */
export const isSent = ({ draft, sent }: Work) => sent?.id === draft.id && !sent.isTold;
/** Words that nobody has made a game from. They mustn't get lost. */
const unsentWords = (work: Work) => (isSent(work) ? "" : work.draft.prompt.trim());
/** We suggested what's in the box, and they haven't changed it. A space more is no change. */
export const isOurs = ({ draft, suggested }: Work) =>
  suggested != null && draft.prompt.trim() === suggested.trim();
const wordsIn = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** We suggested it, and most of our words are still in it. */
function isMostlyOurs({ draft, suggested }: Work) {
  const ours = wordsIn(suggested ?? "");
  const now = new Set(wordsIn(draft.prompt));
  return ours.length > 0 && 2 * ours.filter((word) => now.has(word)).length >= ours.length;
}
/** The box has words that nobody could give them back. */
const isTheirs = (work: Work) =>
  work.draft.prompt.trim() !== "" && !isOurs(work) && !(work.before && isMostlyOurs(work));
/** We chose these goals, and they haven't picked others since. */
export const areGoalsOurs = ({ draft, found }: Work) =>
  found != null && found.join() === draft.goals.join();
/**
 * What they'd want back if something else is put in the box: what they wrote themselves. A
 * suggestion they changed is theirs too, but only if there's nothing that's all their own.
 */
function ownWords(work: Work) {
  if (isOurs(work) || (work.before && isMostlyOurs(work))) return work.before || null;
  return unsentWords(work) || work.before || null;
}

/** All of theirs, in the order they come back. Nothing's in it twice. */
function inOrder(...theirs: (string | null | undefined)[]): Pick<Work, "before" | "older"> {
  const [before = null, ...older] = new Set(theirs.filter((it) => it?.trim()) as string[]);
  return { before, older };
}
/** What's in the box, if there's anything of theirs in it. A sentence they added to ours counts. */
export const theirsIn = (work: Work) => (isOurs(work) ? null : work.draft.prompt.trim());

/** The page is filled anew. What they'd want back comes first, and nothing older is lost. */
export function withOwnKept(work: Work): Pick<Work, "before" | "older"> {
  const { before, older = [] } = work;
  return inOrder(ownWords(work), before, isSent(work) ? null : theirsIn(work), ...older);
}

/**
 * Something else is going into the box. What's theirs in it comes back first, then the rest. An idea
 * of ours that they added to comes right after what's all their own. `before` is empty and not null
 * if there's nothing, because then the page knows that the words in the box are ours.
 */
function withBoxKept(work: Work): Pick<Work, "before" | "older"> {
  const { before, older = [] } = work;
  const box = theirsIn(work);
  const kept = isTheirs(work) ? inOrder(box, before, ...older) : inOrder(before, box, ...older);
  return { ...kept, before: kept.before ?? "" };
}

export const allSent = ({ sent, earlier }: Work) => (sent ? [sent, ...earlier] : earlier);

export function withArrival(work: Work, id: string): Work {
  if (!allSent(work).some((each) => each.id === id && !each.hasArrived)) return work;
  const arrive = (each: Sent) => (each.id === id ? { ...each, hasArrived: true } : each);
  return { ...work, sent: work.sent && arrive(work.sent), earlier: work.earlier.map(arrive) };
}

export const without = (id: string, some: Sent[]) => some.filter((each) => each.id !== id);

/**
 * They know that this one didn't work. If its words aren't in the box any more, because something
 * else took their place while it was being made, they can have them back.
 */
export function withMissed(work: Work, id: string): Work {
  const missed = allSent(work).find((each) => each.id === id && !each.isTold);
  if (!missed) return work;
  const { sent, draft, before, older = [] } = work;
  return {
    ...work,
    sent: sent?.id === id ? { ...sent, isTold: true } : sent,
    earlier: without(id, work.earlier),
    ...(missed.words && draft.id !== id ? inOrder(before, ...older, missed.words) : {}),
  };
}

/**
 * This game is ready, so its words are used and don't come back. Words of theirs that no game was
 * made from still can. The next one starts empty, unless they've begun it already.
 */
export function withReady(old: Work, id: string, child: FamilyChild): Work {
  const ready = allSent(old).find((each) => each.id === id);
  const rest = {
    ...old,
    sent: old.sent?.id === id ? null : old.sent,
    earlier: without(id, old.earlier),
  };
  const { before, older = [] } = old;
  const isUsed = (words: string | null) => words != null && words.trim() === ready?.words;
  if (ready && old.sent?.id === id && isSent(old)) {
    const waiting = inOrder(...[before, ...older].filter((it) => !isUsed(it)));
    return { ...rest, draft: newDraft(child), ...NOTHING_BEFORE, ...waiting };
  }
  if (![before, ...older].some(isUsed)) return rest;
  const waiting = inOrder(...[before, ...older].filter((it) => !isUsed(it)));
  return { ...rest, ...waiting, before: waiting.before ?? "" };
}

/**
 * Fill the page with this one goal. If it's there already, they go on with what they were writing
 * for it. That also makes it safe to do twice.
 */
export function withGoal(old: Work, child: FamilyChild, { subject, code }: GoalInAddress): Work {
  const [first, ...more] = old.draft.goals;
  const isThere = first === code && more.length === 0 && old.draft.subject === subject;
  if (isThere && !isSent(old)) return old;
  return {
    ...old,
    draft: { ...newDraft(child), subject, goals: [code] },
    again: null,
    ...withOwnKept(old),
    ...NO_IDEA,
  };
}

/** What's in the box, if a step back has to find it again. Their own words are in `before`. */
function ideaIn(work: Work, isNewer: boolean): Work["other"] {
  const { prompt, goals } = work.draft;
  if (prompt.trim() === "" || isTheirs(work)) return null;
  const { suggested = null, found = null, level = null } = work;
  return { prompt, goals, suggested, found, level, isNewer };
}

/** Put words of ours in the box. If theirs were there, they can have them back. */
export function withOurs(old: Work, ours: { prompt: string; goals?: string[] }): Work {
  const { draft, found = null } = old;
  const isOurChoice = draft.goals.length === 0 || areGoalsOurs(old);
  return {
    ...old,
    draft: { ...draft, ...ours, id: newId() },
    ...withBoxKept(old),
    suggested: ours.prompt,
    level: ours.goals ? draft.level : null,
    found: ours.goals ? (isOurChoice ? ours.goals : null) : found,
    other: ours.goals ? ideaIn(old, false) : null,
  };
}

/** One step back to the idea before, or forward again. */
export function withOther(old: Work): Work {
  if (!old.other) return old;
  const { prompt, goals, suggested, found, level = null, isNewer } = old.other;
  return {
    ...old,
    draft: { ...old.draft, prompt, goals, id: newId() },
    ...withBoxKept(old),
    suggested,
    level,
    found,
    other: ideaIn(old, !isNewer),
  };
}

/**
 * Without the goals we chose: those were for our idea. If other words of theirs are in the box, also
 * a few that they added to ours, the two change places. So pressing it again and again shows all
 * they ever wrote here.
 */
export function withOwnBack(old: Work): Work {
  const { prompt } = old.draft;
  const isLost = prompt.trim() !== "" && !isOurs(old);
  const waiting = isLost ? [...(old.older ?? []), prompt] : (old.older ?? []);
  const [next = null, ...rest] = waiting;
  return {
    ...old,
    draft: {
      ...old.draft,
      prompt: old.before ?? "",
      goals: areGoalsOurs(old) ? [] : old.draft.goals,
      id: newId(),
    },
    before: next,
    older: rest,
    ...NO_IDEA,
  };
}

/** Goals belong to a subject, and so do words of ours. What they wrote or changed stays. */
export function withSubject(old: Work, subject: Subject): Work {
  if (subject === old.draft.subject) return old;
  const next = isOurs(old) ? withOwnBack(old) : old;
  return {
    ...next,
    draft: { ...next.draft, subject, goals: [], id: newId() },
    ...NO_IDEA,
  };
}
