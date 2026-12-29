import { useCallback, useEffect, useRef, useState } from "react";
import { newId } from "../../api/newId";
import { onNotesForgotten } from "../../api/notes";
import type { FamilyChild } from "../children/useChildren";
import type { Level, Subject } from "../games/content";
import { FIRST_SUBJECT, type OpenGame } from "../games/games";
import type { GoalInAddress } from "./address";
import { MOST_GOALS } from "./builds";
import { keepArrival, keepFor, readFor } from "./kept";
import {
  allSent,
  areGoalsOurs,
  isOurs,
  isSent,
  newDraft,
  NOTHING_BEFORE,
  NOTHING_SENT,
  START,
  theirsIn,
  withArrival,
  withGoal,
  withMissed,
  without,
  withOther,
  withOurs,
  withOwnBack,
  withOwnKept,
  withReady,
  withSubject,
  type Draft,
  type Sent,
  type Work,
} from "./work";

export type MakingWork = ReturnType<typeof useDraft>;

/**
 * Fill the page anew. What they had written there can come back, but not the words that are there
 * now. Other games may be on their way.
 */
function openWith(
  { draft, again }: Pick<Work, "draft" | "again">,
  child: FamilyChild,
  family: FamilyChild[],
) {
  const theirs = readFor(child);
  const { before: own, older = [] } = theirs ? withOwnKept(theirs) : { before: null };
  const [before = null, ...rest] = [own, ...older].filter(
    (it): it is string => it !== null && it !== draft.prompt,
  );
  const { sent, earlier } = theirs ?? NOTHING_SENT;
  keepFor(child, { ...NOTHING_BEFORE, draft, again, before, older: rest, sent, earlier }, family);
}

/**
 * Fill the page Make a game with what's in this game, so they can change it and get another one.
 * Goals belong to a year, so for a child in another year they stay behind.
 */
export function startFrom(game: OpenGame, child: FamilyChild, family: FamilyChild[]) {
  const { title, year, subject, level, type, goals = [], prompt } = game;
  const draft = {
    ...newDraft(child),
    subject,
    level,
    type,
    // A game of our own can have more.
    goals: child.year === year ? goals.slice(0, MOST_GOALS).map(({ code }) => code) : [],
    prompt: prompt ?? "",
  };
  openWith({ draft, again: { title, year } }, child, family);
}

type About = { words: string; subject: Subject | null; level: Level | null };

/** Looked for in the Games bank and not found, so they'd like to make a game about it. */
export function startAbout(about: About, child: FamilyChild, family: FamilyChild[]) {
  const draft = {
    ...newDraft(child),
    subject: about.subject ?? readFor(child)?.draft.subject ?? FIRST_SUBJECT,
    level: about.level ?? START.level,
    prompt: about.words,
  };
  openWith({ draft, again: null }, child, family);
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

  /** Someone signed out, in this tab or another. Nothing on this page is kept from then on (D-31). */
  const isForgotten = useRef(false);
  useEffect(
    () =>
      onNotesForgotten(() => {
        isForgotten.current = true;
      }),
    [],
  );
  useEffect(() => {
    if (!isForgotten.current) keepFor(child, work, family);
  }, [child, work, family]);

  return {
    draft,
    sent,
    again,
    before,
    /** The words in the box are those of a game that's on its way. */
    isBeingMade: isSent(work),
    /** An idea of ours is in the box, and they haven't changed it. */ isIdea: isOurs(work),
    areGoalsOurs: areGoalsOurs(work),
    /** Our idea is in the box, but they've chosen another level since. */
    ideaIsFor: isOurs(work) && work.level !== draft.level ? (work.level ?? null) : null,
    /** Where the other idea is that they can go to */
    otherIdea: work.other ? (work.other.isNewer ? "newer" : "before") : null,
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
    showOther: () => {
      setWork(withOther);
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
        sent: { ...next, words: theirsIn(old) },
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
    setMissed: useCallback((id: string) => {
      setWork((old) => withMissed(old, id));
    }, []),
    setReady: useCallback(
      (id: string) => {
        setWork((old) => withReady(old, id, child));
      },
      [child],
    ),
  };
}
