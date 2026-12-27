import { C, Dot, Leaf, range } from "./paint";

/** A point on the stem, from 0 at the ground to 1 at the tip. */
const onStem = (t: number) => ({
  x: 100 * (1 - t) ** 2 + 168 * t * (1 - t) + 150 * t * t,
  y: 260 * (1 - t) ** 2 + 220 * t * (1 - t) + 24 * t * t,
});

const LEAVES = range(9).map((i) => {
  const at = onStem(0.12 + i * 0.1);
  const next = onStem(0.14 + i * 0.1);
  const turn = (Math.atan2(next.y - at.y, next.x - at.x) * 180) / Math.PI + 90;
  return { ...at, turn, size: 2.3 - i * 0.18 };
});

/** A tall leafy plant for the edge of a wide screen. */
export const Frond = ({ c, bead, className }: { c: string; bead: string; className: string }) => (
  <svg viewBox="0 0 230 260" aria-hidden="true" className={`absolute ${className}`}>
    <path d="M100 260Q84 110 150 24" fill="none" stroke={c} strokeWidth="4" />
    {LEAVES.map(({ x, y, turn, size }) => (
      <g key={y}>
        <Leaf x={x} y={y} turn={turn - 62} size={size} c={c} />
        <Leaf x={x} y={y} turn={turn + 62} size={size} c={c} />
      </g>
    ))}
    <Leaf x={149} y={26} turn={26} size={0.9} c={c} />
    {range(8).map((i) => {
      const { x, y } = onStem(0.17 + i * 0.1);
      return <Dot key={i} x={x} y={y} r={3} c={bead} />;
    })}
  </svg>
);

/** One on each side, once there's room for them. */
export const Fronds = () => (
  <div className="max-lg:hidden">
    <Frond c={C.ink} bead={C.yolk} className="bottom-5 -left-5 w-[clamp(0px,24vw-170px,250px)]" />
    <Frond
      c={C.wine}
      bead={C.pink}
      className="-right-5 bottom-1.5 w-[clamp(0px,24vw-170px,250px)] -scale-x-100"
    />
  </div>
);
