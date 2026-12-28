import { shuffled } from "../../shuffle";

/**
 * Which halves lie on the table. All as the IDs of their pairs, and no React.
 *
 * The other half of every top is always there, so a child never looks for something that isn't.
 * Two pairs come at a time: with one, the two new halves would belong together. When no more are
 * coming, old empty shells lie among the bottoms, so even the last top has some to choose from.
 */
export type Table = {
  /** One for each place. A place can be empty. */
  tops: (string | null)[];
  bottoms: (string | null)[];
  waiting: string[];
  /** The tables after this one. The same text can lie on both, so they never mix. */
  later: string[][];
  /** Brought together on this table, in this order */
  hatched: string[];
};

const AT_A_TIME = 2;

const isId = (id: string | null) => id !== null;

/** Put these in empty places, in any order. What lies there already stays where it is. */
function lay(row: Table["tops"], ids: string[]) {
  const free = shuffled(row.flatMap((id, place) => (id === null ? [place] : [])));
  return ids.reduce((now, id, i) => {
    const place = free[i];
    return place === undefined ? now : now.with(place, id);
  }, row);
}

function add(table: Table, count: number): Table {
  const coming = table.waiting.slice(0, count);
  return {
    ...table,
    tops: lay(table.tops, coming),
    bottoms: lay(table.bottoms, coming),
    waiting: table.waiting.slice(count),
  };
}

/** The start of the first of these tables, with room for so many pairs. */
export const deal = ([now = [], ...later]: string[][], places: number): Table =>
  add(
    {
      tops: Array<null>(places).fill(null),
      bottoms: Array<null>(places).fill(null),
      waiting: now,
      later,
      hatched: [],
    },
    places,
  );

/** These two belong together, and now they're gone. */
export const takeAway = (table: Table, id: string): Table => ({
  ...table,
  tops: table.tops.map((it) => (it === id ? null : it)),
  bottoms: table.bottoms.map((it) => (it === id ? null : it)),
  hatched: [...table.hatched, id],
});

export function refill(table: Table): Table {
  const places = table.tops.length;
  const left = table.tops.filter(isId).length;
  const next = places - left >= AT_A_TIME ? add(table, AT_A_TIME) : table;
  if (!next.tops.some(isId) && next.later.length > 0) return deal(next.later, places);
  if (next.waiting.length > 0 || !next.tops.some(isId)) return next;
  // Not the one that hatched a moment ago: the child would see where it came from.
  const empty = next.hatched.slice(0, -1).filter((id) => !next.bottoms.includes(id));
  return { ...next, bottoms: lay(next.bottoms, shuffled(empty)) };
}
