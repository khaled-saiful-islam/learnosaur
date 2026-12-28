import { clamp } from "../clamp";
import { LETTER, linesOf, longestWord, SMALLEST, SPEAKER } from "../text";

/** How big the stegosaurus and its plates are. In pixels, and no React. */
export type Row = {
  /** The words are on the plates. If they're too long, the plates get numbers instead. */
  onPlates: boolean;
  /** The cards lie beside the dinosaur instead of under it: a phone held sideways. */
  beside: boolean;
  dino: { width: number; height: number };
  /** A plate on its back */
  plate: { width: number; height: number };
  /** A card on the ground. With words on the plates it's the plate, with room for a finger. */
  card: { width: number; height: number };
  /** Of the card's height, for the speaker below a plate */
  speaker: number;
  /** The small plate lies above the words instead of beside them, so a long word stays whole. */
  stacked: boolean;
  /** How many cards lie side by side */
  columns: number;
  /** Of the words on the cards, in rem */
  font: number;
  total: number;
};

type Way = Row & { isWhole: boolean; fits: boolean };

export type Room = { width: number; height: number; rem: number; listen: boolean };

export const GAP = 8;
const LINE = 1.14;
const A_LITTLE = 48;
/** Of a card in a row, from left to right */
const PAPER_EDGES = 24;
const SMALL_PLATE = 38;
/** Longer words may break if there's no other way. "100" as "10" and "0" is another number. */
const STAYS_WHOLE = 10;
const ON_PLATES = [5, 4, 3.25, 2.75, 2.25, 1.75, 1.375, 1.25];
const IN_ROWS = [2.25, 1.75, 1.375, 1.25, 1.0625];
/** The dinosaur's own paper: see `ui/art/BigStego.tsx` */
const PAPER = { width: 400, height: 150 };
const HIGH = PAPER.height / PAPER.width;
const BACK = { from: 40, to: 326, middle: 188 };
/** Its plates stand this far into its back. */
const SINK = 15;
/** How much of a plate can be seen above the highest part of the back */
const ABOVE = 0.86;

/** How high its back is at `x`, from the top of the paper */
const backAt = (x: number) => 6 + 39 * ((x - BACK.middle) / 128) ** 2;

/**
 * Where each plate stands: the middle of its foot, as parts of the dinosaur, and how it leans. On
 * the slope it stands on the higher side, or the back would cover its words.
 */
export const slotsOn = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const each = (BACK.to - BACK.from) / count;
    const x = BACK.from + (i + 0.5) * each;
    const highest = Math.min(backAt(x - each * 0.36), backAt(x), backAt(x + each * 0.36));
    return {
      x: x / PAPER.width,
      y: (highest + SINK) / PAPER.height,
      turn: ((x - BACK.middle) / 128) * 9,
    };
  });

/** The biggest words that fit. `rows` has the cards of every item, so all of them look the same. */
export function rowFor(rows: readonly (readonly string[])[], room: Room): Row {
  const cards = rows.flat();
  const most = Math.max(3, ...rows.map(({ length }) => length));
  const word = longestWord(cards);
  const beside = room.height < 300 && room.width > 560;
  const width = Math.max(200, room.width - 16);
  const widest = Math.min(beside ? width * 0.56 : width, Math.max(820, room.width * 0.4));
  const besideIt = (dino: number) => (beside ? width - dino - 12 : width);
  const linesAt = (font: number, wide: number) =>
    Math.max(...cards.map((text) => linesOf(text, wide / (LETTER * font * room.rem))));
  const fitsIn = (font: number, wide: number) => word * LETTER * font * room.rem <= wide;

  const withPlates = (font: number, dinoWidth: number, space: number): Row | null => {
    const plate = (dinoWidth * (BACK.to - BACK.from)) / PAPER.width / most;
    const inside = plate * 0.9 - 4;
    // First what costs little: this is asked hundreds of times, and long texts take a while.
    if (!fitsIn(font, inside)) return null;
    const lines = linesAt(font, inside);
    if (lines > 2) return null;
    const high = clamp(plate * 1.12, plate * 0.5 + lines * LINE * font * room.rem, plate * 1.45);
    if (high < plate * 0.42 + lines * LINE * font * room.rem) return null;
    const card = {
      width: Math.max(SMALLEST, Math.ceil(plate)),
      height: Math.max(SMALLEST, Math.ceil(high)) + (room.listen ? SPEAKER : 0),
    };
    const columns = [most, Math.ceil(most / 2)].find(
      (count) => count * (card.width + 4) - 4 <= besideIt(dinoWidth),
    );
    if (!columns) return null;
    const dino = { width: dinoWidth, height: dinoWidth * HIGH + high * ABOVE };
    const ground = Math.ceil(most / columns) * (card.height + GAP) + 16;
    const total = beside ? Math.max(dino.height + 12, ground) : dino.height + ground + 8;
    const isGood = total <= space;
    return isGood
      ? {
          onPlates: true,
          beside,
          dino,
          plate: { width: plate, height: high },
          card,
          speaker: room.listen ? SPEAKER : 0,
          stacked: false,
          columns,
          font,
          total,
        }
      : null;
  };
  // Words on the plates are the game. So rather let a small phone scroll a little than lose that.
  for (const extra of [0, A_LITTLE])
    for (const font of ON_PLATES)
      for (let dino = widest; dino >= 150; dino -= 10) {
        const row = withPlates(font, dino, room.height + extra);
        if (row) return row;
      }

  const inRows = (font: number, columns: number, smallest: number): Way => {
    const cell = Math.min((besideIt(widest) - GAP * (columns - 1)) / columns, 620);
    // Beside its words a card has some paper, a small plate, and a speaker.
    const alone = cell - PAPER_EDGES - (room.listen ? SPEAKER : 0);
    const stacked = Math.min(word, STAYS_WHOLE) * LETTER * font * room.rem > alone - SMALL_PLATE;
    const inside = stacked ? alone : alone - SMALL_PLATE;
    const needs = linesAt(font, inside) * LINE * font * room.rem + 22 + (stacked ? 44 : 0);
    const height = Math.max(SMALLEST, needs);
    const ground = Math.ceil(most / columns) * (height + GAP) + 16;
    const plateOf = (dino: number) => (dino * (BACK.to - BACK.from)) / PAPER.width / most;
    const left = beside ? room.height - 12 : room.height - ground - 8;
    const share = HIGH + ((BACK.to - BACK.from) / PAPER.width / most) * 1.2 * ABOVE;
    const dino = clamp(smallest, Math.min(widest, left / share), 520);
    const plate = { width: plateOf(dino), height: plateOf(dino) * 1.2 };
    const high = dino * HIGH + plate.height * ABOVE;
    return {
      onPlates: false,
      beside,
      dino: { width: dino, height: high },
      plate,
      card: { width: cell, height },
      speaker: 0,
      stacked,
      columns,
      font,
      total: beside ? Math.max(high + 12, ground) : high + ground + 8,
      isWhole: fitsIn(font, inside),
      fits:
        !stacked && fitsIn(font, inside) && (beside ? ground : high + ground + 8) <= room.height,
    };
  };
  const ways = [most, Math.ceil(most / 2), 1];
  for (const font of IN_ROWS)
    for (const columns of ways) {
      const row = inRows(font, columns, 210);
      if (row.fits) return row;
    }
  const small = ways.map((columns) => inRows(1.0625, columns, 170));
  const whole = small.filter(({ isWhole }) => isWhole);
  const best = (whole.length > 0 ? whole : small.slice(-1)).toSorted((a, b) => a.total - b.total);
  return best[0] ?? inRows(1.0625, 1, 170);
}
