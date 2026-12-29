import { YEARS } from "../children/years";
import type { Level, Subject } from "../games/content";
import { LEVELS } from "../games/games";
import { isSubject } from "../syllabus/address";

/** What a parent is looking for in the Games bank. Whatever they haven't chosen is null. */
export type Asked = {
  childId: string | null;
  /** Null: the child's own */ year: number | null;
  subject: Subject | null;
  level: Level | null;
  words: string;
};

export const BANK = "/bank";
/** The server takes this many letters. */
export const MOST_LETTERS = 80;

const isLevel = (word: string): word is Level => Object.hasOwn(LEVELS, word);

/** The page's own address: it keeps what they chose, for whoever comes back or loads it again. */
export function bankOf({ childId, year, subject, level, words }: Partial<Asked>) {
  const parts = Object.entries({ child: childId, year, subject, level, words })
    .filter(([, value]) => Boolean(value))
    .map(([name, value]) => [name, String(value)]);
  return parts.length > 0 ? `${BANK}#${new URLSearchParams(parts).toString()}` : BANK;
}

/** What's after the #. People can type anything there. */
export function readAddress(step: string): Asked {
  const parts = new URLSearchParams(step);
  const [subject, level] = [parts.get("subject") ?? "", parts.get("level") ?? ""];
  return {
    childId: parts.get("child"),
    year: YEARS.find((each) => String(each) === parts.get("year")) ?? null,
    subject: isSubject(subject) ? subject : null,
    level: isLevel(level) ? level : null,
    words: (parts.get("words") ?? "").trim().slice(0, MOST_LETTERS),
  };
}

/** One game of the bank. The movement between pages finds its egg by what's after the #. */
export const bankGameAt = (id: string) => `${BANK}/game#${id}`;
export const playBankGameAt = (id: string) => `${BANK}/play#${id}`;
