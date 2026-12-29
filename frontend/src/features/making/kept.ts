import type { FamilyChild } from "../children/useChildren";
import { allSent, withArrival, type Sent, type Work } from "./work";

/**
 * What was written for one child. Each has their own, and a page only ever reads the one of the
 * child it's for: what a parent writes for one must never turn up for the other.
 */
type Kept = { childId: string; work: Work };

const KEY = "learnosaur-making-4";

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
export const readFor = (child: FamilyChild) =>
  readKept().find(({ childId }) => childId === child.id)?.work ?? null;
export function keepFor(child: FamilyChild, work: Work, family: FamilyChild[]) {
  const others = readOurs(family).filter(({ childId }) => childId !== child.id);
  keepAll([{ childId: child.id, work }, ...others]);
}

/**
 * What was asked for in this tab, if nobody knows yet how it ended. It starts with the child whose
 * page was open last, and for each child the newest comes first.
 */
export const onTheirWay = (family: FamilyChild[]): Sent[] =>
  readOurs(family)
    .flatMap(({ work }) => allSent(work))
    .filter(({ isTold }) => !isTold);

/** The server has this one, also if the parent has left the page where they asked for it. */
export function keepArrival(id: string) {
  keepAll(readKept().map((kept) => ({ ...kept, work: withArrival(kept.work, id) })));
}
