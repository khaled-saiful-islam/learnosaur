import { YEARS } from "../children/years";
import type { Subject } from "../games/content";
import { SUBJECTS } from "../games/games";

/** The page's own address: whose list, which subject, and the year if it isn't the child's own. */
export const syllabusOf = (childId: string, subject: Subject, year?: number) =>
  `/syllabus#${[childId, subject, year].filter((part) => part !== undefined).join("/")}`;

const isSubject = (word: string): word is Subject => Object.hasOwn(SUBJECTS, word);

/** What's after the #. People can type anything there. */
export function readAddress(step: string) {
  const [childId = "", subject = "", year = ""] = step.split("/");
  return {
    childId,
    subject: isSubject(subject) ? subject : null,
    year: YEARS.find((each) => String(each) === year) ?? null,
  };
}
