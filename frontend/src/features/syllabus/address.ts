import { YEARS } from "../children/years";
import type { Subject } from "../games/content";
import { SUBJECTS } from "../games/games";

/**
 * The page's own address: whose list, which subject, and the year if it isn't the child's own. With
 * a goal it opens there, for whoever comes back from making a game for it.
 */
export const syllabusOf = (childId: string, subject: Subject, year?: number, code?: string) =>
  `/syllabus#${[childId, subject, year, code].filter((part) => part !== undefined).join("/")}`;

export const isSubject = (word: string): word is Subject => Object.hasOwn(SUBJECTS, word);

/** What's after the #. People can type anything there. */
export function readAddress(step: string) {
  const [childId = "", subject = "", year = "", code = ""] = step.split("/");
  return {
    childId,
    subject: isSubject(subject) ? subject : null,
    year: YEARS.find((each) => String(each) === year) ?? null,
    code: code || null,
  };
}
