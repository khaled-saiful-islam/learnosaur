import type { Petal } from "../../ui/art/Bloom";
import type { Mark, Progress } from "./marks";
import type { Objective } from "../syllabus/syllabus";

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

/** A few words below the flower of a topic. A line may only break between the parts. */
export function topicWords({ well, practising, not }: Count): string[] {
  const all = well + practising + not;
  if (all === 0) return ["Do together"];
  if (not === all) return [STATE_WORDS.not];
  if (well === all) return [all === 1 ? STATE_WORDS.well : "All doing well"];
  if (practising === all) return [all === 1 ? STATE_WORDS.practising : "Practising all"];
  if (practising === 0) return [`${String(well)} doing well`];
  if (well === 0) return [`${String(practising)} practising`];
  return [`${String(well)} doing well,`, `${String(practising)} practising`];
}

/** With fewer answers than this it's too early for "Doing well" (CURR-11). */
const ENOUGH_ANSWERS = 10;

export function howManyRight({ right, asked, plays }: Mark) {
  const counted = `${String(right)} of ${String(asked)} right`;
  if (asked < ENOUGH_ANSWERS) return `${counted} so far`;
  return `${counted} in ${plays === 1 ? "one play" : `the last ${String(plays)} plays`}`;
}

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
