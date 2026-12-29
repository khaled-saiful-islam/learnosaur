import { YEARS } from "../children/years";
import type { Subject } from "../games/content";
import { SUBJECTS } from "../games/games";

/** The last word of the address, if the goal stood in Practise next */
const NEXT = "next";

/**
 * The page's own address: whose list, which subject, and the year if it isn't the child's own. With
 * a goal it opens there, for whoever comes back from making a game for it.
 */
export const syllabusOf = (
  childId: string,
  subject: Subject,
  year?: number,
  code?: string,
  isNext = false,
) =>
  `/syllabus#${[childId, subject, year, code, isNext ? NEXT : undefined]
    .filter((part) => part !== undefined)
    .join("/")}`;

export const isSubject = (word: string): word is Subject => Object.hasOwn(SUBJECTS, word);

/** What's after the #. People can type anything there. */
export function readAddress(step: string) {
  const [childId = "", subject = "", year = "", code = "", place = ""] = step.split("/");
  return {
    childId,
    subject: isSubject(subject) ? subject : null,
    year: YEARS.find((each) => String(each) === year) ?? null,
    code: code || null,
    isNext: place === NEXT,
  };
}
