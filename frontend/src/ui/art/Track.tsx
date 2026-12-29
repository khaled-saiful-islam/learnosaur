import { C, Dot, range } from "./paint";

/** Enough on both sides to leave the widest screen, whichever egg it starts under */
const BEFORE = 12;
const AFTER = 18;
/** How far the path goes up and down between two eggs. `index.css` moves the eggs with it. */
const DIP = 16;

/** Under the egg at `i`, in a drawing where each egg has a width of 100 */
const middleOf = (i: number) => ({ x: i * 100 + 50, y: i % 2 === 0 ? 0 : DIP });
const WAVE = range(BEFORE + AFTER)
  .map((step) => {
    const from = middleOf(step - BEFORE);
    const to = middleOf(step - BEFORE + 1);
    const start = step === 0 ? `M${String(from.x)} ${String(from.y)}` : "";
    return `${start}C${String(from.x + 40)} ${String(from.y)} ${String(to.x - 40)} ${String(to.y)} ${String(to.x)} ${String(to.y)}`;
  })
  .join("");

const LINES = [
  { c: C.inkDeep, width: "valley-track-shade" },
  { c: C.wine, width: "valley-track-ground" },
  { c: C.rose, width: "valley-track-dots" },
];

/**
 * The path under one row of eggs. It comes in from one side of the screen and leaves on the other.
 * Put it in the first egg's place: it follows the others from there, because they're as wide.
 */
export const Track = () => (
  <svg
    viewBox="0 -50 100 100"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="valley-track pointer-events-none absolute inset-x-0 -z-10 w-full overflow-visible"
  >
    {LINES.map(({ c, width }) => (
      <path
        key={width}
        d={WAVE}
        fill="none"
        stroke={c}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className={width}
      />
    ))}
  </svg>
);

/** A flat stone, lying in the path under an egg */
export const FlatStone = () => (
  <svg viewBox="0 0 128 40" aria-hidden="true" className="valley-flat overflow-visible">
    <path
      d="M2 21C2 9 30 3 65 3S126 9 126 21S98 38 64 38S2 33 2 21Z"
      fill={C.inkDeep}
      opacity=".45"
    />
    <path d="M2 17C2 6 30 1 65 1S126 6 126 17S98 33 64 33S2 28 2 17Z" fill={C.mark} />
    <path
      d="M12 17C12 9 36 5 65 5S116 9 116 17"
      fill="none"
      stroke={C.far}
      strokeWidth="3"
      strokeLinecap="round"
    />
    {[
      [15, 23],
      [27, 27],
      [101, 27],
      [113, 23],
    ].map(([x = 0, y = 0]) => (
      <Dot key={x} x={x} y={y} r={1.8} c={C.hill} />
    ))}
  </svg>
);
