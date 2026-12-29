import { useEffect, useState } from "react";
import { useProgressHere } from "../progress/marks";
import { hardest, lastPractised, MOST_NEXT, newToTry } from "../progress/progress";
import type { ComingBack } from "./comeBackTo";
import { useLeads, usePicking } from "./picking";
import type { Topic } from "./syllabus";
import { useIsWide } from "./useIsWide";

/** How long the page may wait for the marks. After that the topics are there without them. */
const PATIENCE_MS = 600;
/** Whoever comes back to Practise next came for that, and it can't be there without the marks. */
const PATIENCE_BACK_MS = 10_000;

/** So many goals, hard or new, fill the sheet beside the list. */
const FILL_SHEET = 6;

/** The number of the row Practise next. The topics count from 0. */
export const NEXT = -1;

/**
 * Which topic is open, by its number: Practise next, if there's anything in it. If not, and there's
 * room for it beside the list, the topic they practised last, or else the first. That's decided once,
 * so marks that come late, or newer ones, never take away or move what someone is reading. What's in
 * Practise next always follows the newest marks.
 */
export function useOpenTopic(topics: Topic[], back: ComingBack | null) {
  const isWide = useIsWide();
  const progress = useProgressHere();
  const marks = progress?.marks ?? null;
  const isPicking = usePicking() !== null;
  // In another year no game can be made, so nothing is pointed out.
  const canMake = useLeads() !== null || isPicking;
  const hard = marks && canMake ? hardest(topics, marks) : [];
  // On a phone the topics are below them, so there are only a few.
  // From the topic practised last. Where they start and how many there are stays for as long as the
  // page is open: else a goal that someone is reading would go when the child plays another topic.
  const [asFound, setAsFound] = useState<{ from: number; hard: number } | null>(null);
  if (asFound === null && marks)
    setAsFound({ from: lastPractised(topics, marks) ?? 0, hard: hard.length });
  const { from, hard: hardFirst } = asFound ?? { from: 0, hard: 0 };
  const most = isWide ? FILL_SHEET - hardFirst : MOST_NEXT;
  const fresh = marks && canMake ? newToTry(topics, marks, most, from) : [];
  const inNext = [...hard, ...fresh].map(({ code }) => code);

  const home = topics.findIndex(({ objectives }) =>
    objectives.some(({ code }) => code === back?.code),
  );
  const [open, setOpen] = useState<number | null>(null);
  /** Null until it's decided what's open first. Were the marks too late for that? */
  const [start, setStart] = useState<{ wasLate: boolean } | null>(null);
  const isLate = useIsLate(back?.isNext ? PATIENCE_BACK_MS : PATIENCE_MS);
  const isKnown = !progress || progress.isMissing || marks !== null;

  /** Without Practise next */
  const usual = () => (isWide ? (lastPractised(topics, marks ?? new Map()) ?? 0) : null);
  // On a phone, a few goals to pick would fill the screen and look like the whole choice.
  const first = () => (inNext.length > 0 && (isWide || !isPicking) ? NEXT : usual());
  const isStillNext = back?.isNext === true && inNext.includes(back.code);
  if (start === null && (isKnown || isLate)) {
    setStart({ wasLate: !isKnown });
    setOpen(home < 0 ? first() : isStillNext ? NEXT : home);
  } else if (open === NEXT && inNext.length === 0) {
    setOpen(usual());
  } else if (start !== null && open === null && isWide) {
    // They turned a tablet. Beside the list, one is always open.
    setOpen(first());
  }
  return {
    isWide,
    /** Until then, nobody knows what the first row is. */ isReady: start !== null,
    open,
    choose: setOpen,
    hard,
    fresh,
    /** Practise next may still come, or its place is empty by now. */
    keepsPlace: start?.wasLate === true && canMake,
  };
}

function useIsLate(patience: number) {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLate(true);
    }, patience);
    return () => {
      clearTimeout(timer);
    };
  }, [patience]);
  return isLate;
}
