import { lengthOf, letters } from "../../ui/letters";
import type { GameContent, GameType } from "../games/content";

type ItemOf<T> = T extends { pairs: (infer I)[] }
  ? I
  : T extends { items: (infer I)[] }
    ? I
    : never;

/** One question on its own. Sorting also needs its groups, because the answer is one of them. */
export type Question = {
  [T in GameContent as T["type"]]: Omit<T, "items" | "pairs"> & { item: ItemOf<T> };
}[GameType];

const withId = <T extends { id: string }>(items: T[], id: string) =>
  items.find((item) => item.id === id);

export function questionIn(content: GameContent, id: string): Question | null {
  switch (content.type) {
    case "sort": {
      const item = withId(content.items, id);
      return item ? { type: content.type, groups: content.groups, item } : null;
    }
    case "match": {
      const item = withId(content.pairs, id);
      return item ? { type: content.type, item } : null;
    }
    case "order": {
      const item = withId(content.items, id);
      return item ? { type: content.type, item } : null;
    }
    case "spot": {
      const item = withId(content.items, id);
      return item ? { type: content.type, item } : null;
    }
    case "quick": {
      const item = withId(content.items, id);
      return item ? { type: content.type, item } : null;
    }
  }
}

/** A game with nothing but this question, for whatever can show a whole game. */
export function contentOf(question: Question): GameContent {
  if (question.type === "match") return { type: question.type, pairs: [question.item] };
  if (question.type === "sort") {
    const { type, groups, item } = question;
    return { type, groups, items: [item] };
  }
  if (question.type === "order") return { type: question.type, items: [question.item] };
  if (question.type === "spot") return { type: question.type, items: [question.item] };
  return { type: question.type, items: [question.item] };
}

const LONGEST = 80;
export const LONGEST_REASON = 160;
/** What a parent writes in, in the order it's on the page. The reason comes last. */
const BOXES: Record<GameType, string[]> = {
  sort: ["text"],
  match: ["left", "right"],
  order: ["ask", "cards"],
  spot: ["ask", "lines", "fix"],
  quick: ["ask", "choices"],
};
/** What they choose by tapping */
const CHOSEN: Partial<Record<GameType, string>> = { sort: "group", spot: "wrong", quick: "answer" };

/** As the server writes it down */
const asKept = (text: string) => text.trim().normalize("NFC");
const tidyValue = (value: unknown): unknown => {
  if (typeof value === "string") return asKept(value);
  return Array.isArray(value) ? value.map(tidyValue) : value;
};
/** Without the spaces around its words */
export const tidy = (question: Question): Question => ({
  ...question,
  // The same shape again, with other words in it
  item: Object.fromEntries(
    Object.entries(question.item).map(([name, value]) => [name, tidyValue(value)]),
  ) as never,
});

/** Does a parent see the same question? What's read aloud and its goal aren't on the page. */
export function isSame(one: Question, other: Question) {
  const seen = (question: Question) => {
    const { type } = question;
    const item = new Map<string, unknown>(Object.entries(tidy(question).item));
    return JSON.stringify(
      [...BOXES[type], CHOSEN[type] ?? "", "why"].map((name) => item.get(name)),
    );
  };
  return one.type === other.type && seen(one) === seen(other);
}

/** The words a voice reads. They have words of their own for that, if those don't read well. */
const spokenIn = (question: Question) => {
  const [first = ""] = BOXES[question.type];
  return asKept(String(new Map<string, unknown>(Object.entries(question.item)).get(first)));
};

/**
 * What a parent wrote, on top of a version that's newer than the one they started from. Whatever
 * they can't see comes from the newest one. Only what's read aloud goes with its words, or the
 * voice would say something that isn't there.
 */
export function onTopOf(newest: Question, was: Question, mine: Question): Question {
  const same = [newest, was].find((each) => spokenIn(each) === spokenIn(mine));
  const seen = [...BOXES[mine.type], CHOSEN[mine.type], "why"];
  const written = Object.entries(mine.item).filter(([name]) => seen.includes(name));
  const item = { ...newest.item, ...Object.fromEntries(written), say: same?.item.say ?? null };
  return { ...mine, item: item as never };
}

/** What still has to be put right, by the name of its box: `ask`, or `choices.1` for the second. */
export function problemsIn(question: Question): Record<string, string> {
  const item = new Map<string, unknown>(Object.entries(question.item));
  const texts = [...BOXES[question.type], "why"].flatMap((name) => {
    const value = item.get(name);
    return Array.isArray(value)
      ? value.map((text, i) => ({ name: `${name}.${String(i)}`, text: String(text) }))
      : [{ name, text: String(value) }];
  });
  return Object.fromEntries(
    texts.flatMap(({ name, text }) => {
      const problem = problemWith(text, name === "why" ? LONGEST_REASON : LONGEST);
      return problem ? [[name, problem]] : [];
    }),
  );
}

export const EMPTY = "Write something here.";
function problemWith(text: string, most: number) {
  const length = lengthOf(text);
  if (length === 0) return EMPTY;
  return length > most ? `That's ${letters(length - most)} too long.` : null;
}
