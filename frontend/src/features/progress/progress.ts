import type { Petal } from "../../ui/art/Bloom";
import type { Mark, Progress } from "./marks";
import type { Objective, Topic } from "../syllabus/syllabus";

export type Marks = ReadonlyMap<string, Mark>;

export type State = "well" | "practising" | "not";
export const STATE_WORDS: Record<State, string> = {
  well: "Doing well",
  practising: "Practising",
  not: "Not practised yet",
};

export const stateOf = (mark: Mark | undefined): State =>
  mark ? (mark.state === "doing_well" ? "well" : "practising") : "not";

export type Count = Record<State | "together", number>;

/** A goal to do together never has a state, whatever was played (CURR-8). */
export function countOf(goals: Objective[], marks: Marks): Count {
  const states = goals.map(({ code, practice }) =>
    practice === "together" ? "together" : stateOf(marks.get(code)),
  );
  const count = (state: keyof Count) => states.filter((each) => each === state).length;
  return {
    well: count("well"),
    practising: count("practising"),
    not: count("not"),
    together: count("together"),
  };
}

/** A few words beside the flower of a topic. A line may only break between the parts. */
export function topicWords({ well, practising, not }: Count): string[] {
  const all = well + practising + not;
  if (all === 0) return ["Do together"];
  if (not === all) return [STATE_WORDS.not];
  if (well === all) return [all === 1 ? STATE_WORDS.well : "All doing well"];
  if (practising === all) return [all === 1 ? STATE_WORDS.practising : "Practising all"];
  const parts = [
    ...(well ? [`${String(well)} doing well`] : []),
    ...(practising ? [`${String(practising)} practising`] : []),
    ...(not ? [`${String(not)} not yet`] : []),
  ];
  return parts.map((part, i) => (i < parts.length - 1 ? `${part},` : part));
}

/** The same above the goals of the open topic, in full. Nothing if there's nothing to count. */
export function allWords(count: Count): string {
  const { well, practising, not } = count;
  const parts = [
    ...(well ? [`${String(well)} doing well`] : []),
    ...(practising ? [`${String(practising)} practising`] : []),
    ...(not ? [`${String(not)} not practised yet`] : []),
  ];
  if (parts.length === 0) return "";
  return parts.length === 1 ? topicWords(count).join(" ") : parts.join(", ");
}

/** Which topic had the latest play of any of its goals. Null if none of them was ever played. */
export function lastPractised(topics: Topic[], marks: Marks): number | null {
  const latest = topics.map(({ objectives }) =>
    objectives
      .filter(({ practice }) => practice === "game")
      .map(({ code }) => marks.get(code)?.last_played ?? "")
      .reduce((a, b) => (b > a ? b : a), ""),
  );
  const last = latest.reduce((a, b) => (b > a ? b : a), "");
  return last ? latest.indexOf(last) : null;
}

/** As many as one game can practise */
export const MOST_NEXT = 3;
/**
 * With this part right it isn't hard: it needs more plays, or it's going well (CURR-11). The server
 * decides what "Doing well" is, in `progress/states.py`. If that changes, this changes too.
 */
const MOSTLY_RIGHT = 0.8;
/** One wrong answer can be a slip. */
const FEWEST_WRONG = 2;

const withTopics = (topics: Topic[]): Objective[] =>
  topics.flatMap(({ name, objectives }) => objectives.map((goal) => ({ ...goal, from: name })));

/**
 * What needs practice most, the smallest part right first. With the same part right, more answers
 * say more. Each goal knows its topic.
 */
export function hardest(topics: Topic[], marks: Marks): Objective[] {
  return withTopics(topics)
    .flatMap((goal) => {
      const mark = goal.practice === "game" ? marks.get(goal.code) : undefined;
      if (!mark || stateOf(mark) === "well") return [];
      const { right, asked } = mark;
      const part = right / asked;
      const isHard = part < MOSTLY_RIGHT && asked - right >= FEWEST_WRONG;
      return isHard ? [{ goal, part, asked }] : [];
    })
    .toSorted((a, b) => a.part - b.part || b.asked - a.asked)
    .slice(0, MOST_NEXT)
    .map(({ goal }) => goal);
}

/**
 * What a game can practise and they never did, at most so many. They're in the order of the list:
 * from this topic to the end, and then around from the start.
 */
export function newToTry(topics: Topic[], marks: Marks, most: number, start: number): Objective[] {
  return withTopics([...topics.slice(start), ...topics.slice(0, start)])
    .filter(({ code, practice }) => practice === "game" && !marks.has(code))
    .slice(0, most);
}

/** With fewer answers than this it's too early for "Doing well": `FEWEST_ANSWERS` on the server. */
const ENOUGH_ANSWERS = 10;

export const howManyRight = ({ right, asked }: Mark) =>
  `${String(right)} of ${String(asked)} right${asked < ENOUGH_ANSWERS ? " so far" : ""}`;

/** With fewer petals than this it looks like a bud. */
const LEAST_PETALS = 4;
const SMALL_FLOWER = 6;

/** How many petals the flower of a topic has, with so many goals that a game can practise */
export const petalsFor = (goals: number) => (goals < LEAST_PETALS ? SMALL_FLOWER : goals);

/** A petal for each goal, the best first. If there are only a few goals, each one has more petals. */
export function paintOf({ well, practising, not }: Count): Petal[] {
  const all = well + practising + not;
  if (all === 0) return [];
  const each = petalsFor(all) / all;
  const petals = (count: number, petal: Petal) => Array<Petal>(count * each).fill(petal);
  return [...petals(well, "full"), ...petals(practising, "half"), ...petals(not, "pale")];
}

/**
 * The petals of a topic's flower. Until we know how it's going they're only drawn, so a flower can
 * open but never wilts. Without any marks it only says how much there is to learn.
 */
export function petalsOf(goals: Objective[], progress: Progress | null): number | Petal[] {
  if (!progress || progress.isMissing) return goals.length;
  return paintOf(countOf(goals, progress.marks ?? new Map()));
}
