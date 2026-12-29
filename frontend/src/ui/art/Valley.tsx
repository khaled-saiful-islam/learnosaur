import { useId } from "react";
import { Baby } from "./Baby";
import { Fronds } from "./Frond";
import { C, Dots, Leaves, range, Stroke } from "./paint";
import { Patterns, Sun } from "./Scenery";
import { Volcano } from "./Volcano";

/** How high a hill is at `x`. Both go from 0 to 1. */
type Shape = (x: number) => number;

const climb = (x: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** Low behind the child's own dinosaur, and high on the right, where the hatched ones live */
const farHill: Shape = (x) =>
  0.56 + 0.32 * climb(x, 0.26, 0.62) + 0.055 * Math.sin(x * 11 + 0.6) + 0.02 * Math.sin(x * 23);
/** On a phone it's high everywhere, or the dinosaur and the egg would hide who lives there. */
const farHillOnPhone: Shape = (x) => 0.9 + 0.05 * Math.sin(x * 7 - 0.6);
/** Almost level: a dinosaur, a nest and a sign stand on it. */
const nearHill: Shape = (x) => 0.985 + 0.015 * Math.sin(x * 7.2 + 0.4);
/** The front of the picture, where the path goes */
const front: Shape = (x) => 0.55 + 0.4 * Math.sin(x * 6.4 - 1.1);

/** Fine enough to look round on the widest screen */
const STEPS = 120;
export const outlineOf = (shape: Shape) =>
  `M0 1${range(STEPS + 1)
    .map((i) => `L${(i / STEPS).toFixed(4)} ${(1 - shape(i / STEPS)).toFixed(4)}`)
    .join("")}V1Z`;
const FAR = outlineOf(farHill);
const FAR_ON_PHONE = outlineOf(farHillOnPhone);
const NEAR = outlineOf(nearHill);
const FRONT = outlineOf(front);

type HillProps = {
  outline: string;
  c: string;
  className: string;
  /** Leaves on a far hill, grass on a near one. A shadow has none. */ print?: "mark" | "grass";
};

/** A hill as large as its box. Its print keeps its own shape, however wide the hill gets. */
export function Hill({ outline, c, print, className }: HillProps) {
  const id = useId();
  return (
    <svg aria-hidden="true" className={`scenery absolute inset-x-0 w-full ${className}`}>
      <Patterns id={id} />
      <clipPath id={`${id}hill`} clipPathUnits="objectBoundingBox">
        <path d={outline} />
      </clipPath>
      <rect width="100%" height="100%" fill={c} clipPath={`url(#${id}hill)`} />
      {/* Not in the way, so a test can see what colour is behind the words. */}
      {print && (
        <rect
          className="valley-print"
          fill={`url(#${id}${print})`}
          clipPath={`url(#${id}hill)`}
          pointerEvents="none"
        />
      )}
    </svg>
  );
}

/**
 * The land in front of the picture: its curved top, which rises over whatever is behind it, and the
 * small plants on it. They're so close to its own green that words on top stay easy to read.
 */
export function FrontLand({
  ferns = false,
}: {
  /** One in each corner, once the sign no longer stands there */ ferns?: boolean;
}) {
  const id = useId();
  return (
    <>
      <Hill outline={FRONT} c={C.plum} className="valley-edge -translate-y-2 opacity-20" />
      <Hill outline={FRONT} c={C.land} className="valley-edge" />
      <span className="valley-plants" aria-hidden="true">
        <svg>
          <pattern id={id} width="150" height="104" patternUnits="userSpaceOnUse">
            <Sprig x={34} y={46} turn={-14} />
            <Sprig x={112} y={96} turn={12} />
            <Dots
              c={C.hill}
              at={[
                [92, 28, 2.4],
                [102, 22, 2.4],
                [12, 86, 2.4],
                [22, 92, 2.4],
              ]}
            />
          </pattern>
          <rect width="100%" height="100%" fill={`url(#${id})`} opacity=".7" />
        </svg>
      </span>
      {ferns && (
        <span className="valley-ferns valley-if-wide" aria-hidden="true">
          <Fronds />
        </span>
      )}
    </>
  );
}

/** A small plant with five leaves */
const Sprig = ({ x, y, turn }: { x: number; y: number; turn: number }) => (
  <g transform={`translate(${String(x)} ${String(y)}) rotate(${String(turn)})`}>
    <Stroke d="M0 0V-26" c={C.hill} width={2.4} />
    <Leaves
      c={C.hill}
      at={[
        [0, -4, -58, 0.52],
        [0, -4, 58, 0.52],
        [0, -14, -46, 0.46],
        [0, -14, 46, 0.46],
        [0, -22, 0, 0.5],
      ]}
    />
  </g>
);

/**
 * Where the hatched ones stand, the first one first. On a wide screen that's to the right of the
 * nest, or its egg would hide them. The pale green ones stand in front of the volcano, because the
 * sky is almost their own colour.
 */
const PLACES = [
  { x: 0.74, onPhone: 0.81, near: 0.2, coat: 2 },
  { x: 0.62, onPhone: 0.45, near: 0.6, coat: 1 },
  { x: 0.86, onPhone: 0.58, near: 0.7, coat: 3 },
  { x: 0.68, onPhone: 0.32, near: 0.9, coat: 0 },
  { x: 0.8, onPhone: 0.93, near: 0.8, coat: 2 },
  { x: 0.92, onPhone: 0.19, near: 0.1, coat: 1 },
  { x: 0.56, onPhone: 0.07, near: 0.3, coat: 3 },
  { x: 0.973, onPhone: 0.695, near: 1, coat: 0 },
] as const;
const percent = (part: number) => `${String(part * 100)}%`;

type ValleyProps = {
  /** One small dinosaur for each game that has hatched. There's room for eight. */ babies: number;
};

/**
 * A child's own valley, behind whatever stands in it. It's measured from the feet of what stands on
 * the near hill, so that never floats or sinks, however long a name is or however large the words.
 */
export const Valley = ({ babies }: ValleyProps) => (
  <div className="valley absolute inset-0 -z-10">
    <svg viewBox="-370 -370 740 740" aria-hidden="true" className="scenery valley-sun absolute">
      <Sun x={0} y={0} r={150} />
    </svg>
    <svg viewBox="680 282 450 340" aria-hidden="true" className="scenery valley-volcano absolute">
      <Volcano />
    </svg>
    <Hill outline={FAR} c={C.far} print="mark" className="valley-far valley-if-wide" />
    <Hill outline={FAR_ON_PHONE} c={C.far} print="mark" className="valley-far valley-if-phone" />
    <div data-testid="babies" className="valley-far absolute inset-x-0">
      {PLACES.slice(0, babies).map(({ x, onPhone, near, coat }) => (
        <span
          key={x}
          data-testid="baby"
          className="valley-baby absolute block"
          style={{
            zIndex: Math.round(near * 10),
            ["--near" as string]: near,
            ["--x" as string]: percent(x),
            ["--y" as string]: percent(farHill(x)),
            ["--phone-x" as string]: percent(onPhone),
            ["--phone-y" as string]: percent(farHillOnPhone(onPhone)),
          }}
        >
          <span
            className="valley-cheer block size-full"
            style={{ animationDelay: `${String(0.5 + x * 0.7)}s` }}
          >
            <Baby coat={coat} />
          </span>
        </span>
      ))}
    </div>
    {/* The thin shadow behind it, as if it were cut from paper */}
    <Hill outline={NEAR} c={C.plum} className="valley-near -translate-y-2 opacity-20" />
    <Hill outline={NEAR} c={C.hill} print="grass" className="valley-near" />
  </div>
);
