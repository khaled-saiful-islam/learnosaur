import type { ReactNode } from "react";

/** The small painted ornaments that every drawing is built from. */

export const C = {
  ink: "var(--color-ink)",
  inkDeep: "var(--color-ink-deep)",
  mint: "var(--color-mint)",
  pink: "var(--color-pink)",
  rose: "var(--color-rose)",
  wine: "var(--color-wine)",
  plum: "var(--color-plum)",
  plumDeep: "var(--color-plum-deep)",
  verm: "var(--color-verm)",
  vermDeep: "var(--color-verm-deep)",
  yolk: "var(--color-yolk)",
  shell: "var(--color-shell)",
  lilac: "var(--color-lilac)",
  lagoon: "var(--color-lagoon)",
  hill: "var(--color-hill)",
  far: "var(--color-far)",
  sun: "var(--color-sun)",
  ray: "var(--color-ray)",
  mark: "var(--color-mark)",
  grass: "var(--color-grass)",
  land: "var(--color-land)",
};

export const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Where the pieces of a row stand, so it goes all the way around a shell */
export const across = (step: number) =>
  range(Math.ceil(104 / step)).map((i) => i * step + step / 2 - 2);

type DotProps = { x: number; y: number; r: number; c: string; className?: string };
export const Dot = ({ x, y, r, c, className }: DotProps) => (
  <circle cx={x} cy={y} r={r} fill={c} className={className} />
);

type LeafProps = { x: number; y: number; turn?: number; size: number; c: string };
export const Leaf = ({ x, y, turn = 0, size, c }: LeafProps) => (
  <path
    transform={`translate(${String(x)} ${String(y)}) rotate(${String(turn)}) scale(${String(size)})`}
    d="M0 0C6 -9 6 -20 0 -30C-6 -20 -6 -9 0 0Z"
    fill={c}
  />
);

/** A row of dots around a point. */
type RingProps = DotProps & { count: number; radius: number; start?: number };
export const Ring = ({ x, y, r, c, count, radius, start = 0 }: RingProps) =>
  range(count).map((i) => {
    const angle = start + (i * 2 * Math.PI) / count;
    return (
      <Dot key={i} x={x + radius * Math.cos(angle)} y={y + radius * Math.sin(angle)} r={r} c={c} />
    );
  });

type PetalsProps = { x: number; y: number; size: number; count: number; c: string; start?: number };
export const Petals = ({ x, y, size, count, c, start = 0 }: PetalsProps) =>
  range(count).map((i) => (
    <Leaf key={i} x={x} y={y} turn={start + (360 / count) * i} size={size} c={c} />
  ));

type RosetteProps = {
  x: number;
  y: number;
  r: number;
  count: number;
  petal: string;
  heart: string;
  seed: string;
};
export const Rosette = ({ x, y, r, count, petal, heart, seed }: RosetteProps) => (
  <>
    <Petals x={x} y={y} size={r / 30} count={count} c={petal} />
    <Dot x={x} y={y} r={r * 0.3} c={heart} />
    <Dot x={x} y={y} r={r * 0.13} c={seed} />
  </>
);

/** Where it can look around, that page's own styles move the pupil and the light in it. */
export const Eye = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <>
    <Dot x={x} y={y} r={r} c={C.shell} />
    <Dot x={x + r * 0.15} y={y} r={r * 0.55} c={C.plum} className="pupil" />
    <Dot x={x + r * 0.35} y={y - r * 0.25} r={r * 0.17} c={C.shell} className="pupil-light" />
  </>
);

/** Many leaves or dots at once: [x, y, turn, size] and [x, y, r]. */
export const Leaves = ({ at, c }: { at: [number, number, number, number][]; c: string }) =>
  at.map(([x, y, turn, size]) => (
    <Leaf
      key={`${String(x)} ${String(y)} ${String(turn)}`}
      x={x}
      y={y}
      turn={turn}
      size={size}
      c={c}
    />
  ));

export const Dots = ({ at, c }: { at: [number, number, number][]; c: string }) =>
  at.map(([x, y, r]) => <Dot key={`${String(x)} ${String(y)}`} x={x} y={y} r={r} c={c} />);

/** A small smile, or any other thin line with round ends. */
export const Stroke = ({ d, c, width = 2.6 }: { d: string; c: string; width?: number }) => (
  <path d={d} stroke={c} strokeWidth={width} fill="none" strokeLinecap="round" />
);

/** One dinosaur. It fills the space it's given, with its feet at the bottom. */
export const Drawing = ({ size, children }: { size: string; children: ReactNode }) => (
  <svg
    viewBox={`0 0 ${size}`}
    preserveAspectRatio="xMidYMax"
    aria-hidden="true"
    className="block size-full overflow-visible"
  >
    {children}
  </svg>
);
