import type { Topic } from "./syllabus";

const LETTERS_IN_A_LINE = 48;
/** The name and the space around it, in lines of text */
const NAME = 5;
const SPACE = 0.6;

/** About how tall a topic is, in lines of text. It only has to be right enough to compare. */
export const heightOf = ({ objectives }: Topic) =>
  objectives.reduce(
    (sum, { words, code, practice }) =>
      sum +
      Math.ceil((words.length + code.length + 1) / LETTERS_IN_A_LINE) +
      (practice === "together" ? 1 : 0) +
      SPACE,
    NAME,
  );

type Columns<T> = [T[], T[]];

/** Each one goes where there's more room at that moment. */
const whereThereIsRoom = <T>(all: T[], height: (one: T) => number) =>
  all.reduce<{ columns: Columns<T>; tall: [number, number] }>(
    ({ columns: [left, right], tall: [l, r] }, one) =>
      l <= r
        ? { columns: [[...left, one], right], tall: [l + height(one), r] }
        : { columns: [left, [...right, one]], tall: [l, r + height(one)] },
    { columns: [[], []], tall: [0, 0] },
  ).columns;

/** A hole this small isn't worth reading in another order for. */
const SMALL_HOLE = 5;

/**
 * Two columns that end at about the same height, each read from top to bottom. The order stays as
 * it was, with a cut somewhere in the middle, unless one long topic would leave a big hole.
 */
export function inTwoColumns<T>(all: T[], height: (one: T) => number): Columns<T> {
  const tallest = (columns: Columns<T>) =>
    Math.max(...columns.map((column) => column.reduce((sum, one) => sum + height(one), 0)));
  const cut = all
    .map((_, i): Columns<T> => [all.slice(0, i + 1), all.slice(i + 1)])
    .reduce((best, next) => (tallest(next) < tallest(best) ? next : best), [all, []]);
  const other = whereThereIsRoom(all, height);
  return tallest(other) < tallest(cut) - SMALL_HOLE ? other : cut;
}
