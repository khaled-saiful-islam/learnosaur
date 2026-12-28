import { C, Dot, Leaf, range, Stroke } from "./paint";

/** A petal from its foot at 0,0 to its tip about 30 above it. It's widest `at` this height. */
const SHAPES = [
  { d: "M0 0C7 -8 8 -22 0 -31C-8 -22 -7 -8 0 0Z", half: 5.7, at: 15 },
  { d: "M0 0C9 -7 10 -30 0 -30C-10 -30 -9 -7 0 0Z", half: 7.2, at: 18 },
  { d: "M0 0C2 -8 13 -17 10 -26C7 -32 -7 -32 -10 -26C-13 -17 -2 -8 0 0Z", half: 10.6, at: 22 },
] as const;
/** `back` shows between the petals, so each one can be told from the next. */
const PAINTS = [
  { petal: C.yolk, back: C.verm, heart: C.wine, seed: C.yolk },
  { petal: C.lilac, back: C.plum, heart: C.plum, seed: C.yolk },
  { petal: C.verm, back: C.sun, heart: C.sun, seed: C.wine },
  { petal: C.shell, back: C.verm, heart: C.verm, seed: C.shell },
  { petal: C.pink, back: C.wine, heart: C.ink, seed: C.pink },
  { petal: C.mint, back: C.ink, heart: C.verm, seed: C.shell },
] as const;

/** Half of the widest petal. Wider ones run into each other and look like one shape. */
const WIDEST = 9.4;
/** Between two petals of a bud, in degrees */
const BUD_STEP = 50;

/** How far a petal has been painted */
export type Petal = "full" | "half" | "pale";

/** Where each petal points. One or two make a bud, and more go all the way round. */
const turns = (count: number) =>
  count < 3
    ? range(count).map((i) => (i - (count - 1) / 2) * BUD_STEP)
    : range(count).map((i) => (360 / count) * i);

/**
 * A flower with as many petals as it's told. Few petals are wide and many are narrow, so they
 * always make a full flower and never hide each other. Each `kind` looks different: they come
 * round again after 18.
 *
 * With a list of petals, each one is painted as far as it says. A pale one is only drawn.
 */
export function Bloom({ kind, petals: asked }: { kind: number; petals: number | Petal[] }) {
  const painted = typeof asked === "number" ? null : asked;
  const petals = typeof asked === "number" ? asked : asked.length;
  const isPainted = !painted || painted.every((petal) => petal === "full");
  const isBlank = painted?.every((petal) => petal === "pale");
  const paint = PAINTS[kind % PAINTS.length] ?? PAINTS[0];
  const shape = SHAPES[(kind + Math.floor(kind / PAINTS.length)) % SHAPES.length] ?? SHAPES[0];
  const isBud = petals < 3;
  const step = isBud ? BUD_STEP : 360 / petals;
  const room = shape.at * Math.tan((Math.min(step, 80) / 2) * (Math.PI / 180));
  const wide = Math.min(WIDEST, room * 0.94) / shape.half;
  return (
    <svg viewBox="-36 -36 72 72" aria-hidden="true" className="block w-full overflow-visible">
      <g transform={isBud ? "translate(0 13) scale(1.3)" : undefined}>
        {isBud ? (
          <>
            <Stroke d="M0 0V18" c={C.mark} width={2.6} />
            <Leaf x={0} y={3} turn={-72} size={0.7} c={C.mark} />
            <Leaf x={0} y={3} turn={72} size={0.7} c={C.mark} />
          </>
        ) : (
          isPainted && <Dot x={0} y={0} r={petals < 5 ? 13 : 18} c={paint.back} />
        )}
        {turns(petals).map((turn, i) => {
          const petal = painted?.[i] ?? "full";
          return (
            <g key={turn} data-petal={petal} transform={`rotate(${String(turn)})`}>
              {petal !== "full" && <Outline d={shape.d} wide={wide * 0.98} />}
              {petal !== "pale" && (
                <g transform={petal === "half" ? "scale(.62)" : undefined}>
                  <path
                    d={shape.d}
                    fill={paint.petal}
                    transform={`scale(${String(wide * 1.08)} 1.08)`}
                  />
                  <Leaf x={0} y={-7} size={0.42} c={paint.back} />
                  {wide > 0.9 && <Dot x={0} y={-24.5} r={1.7} c={paint.back} />}
                </g>
              )}
            </g>
          );
        })}
        {isBlank ? (
          <circle r={8} fill={C.hill} stroke={C.far} strokeWidth={1.8} />
        ) : (
          <>
            <Dot x={0} y={0} r={isBud ? 6 : 8.5} c={paint.heart} />
            <Dot x={0} y={0} r={isBud ? 2.4 : 3.4} c={paint.seed} />
          </>
        )}
      </g>
    </svg>
  );
}

/** A petal that's still to be painted */
const Outline = ({ d, wide }: { d: string; wide: number }) => (
  <path
    d={d}
    fill={C.shell}
    fillOpacity=".1"
    stroke={C.far}
    strokeWidth="1.8"
    vectorEffect="non-scaling-stroke"
    transform={`scale(${String(wide)} 1)`}
  />
);

/** A flower that hasn't opened yet, in the same colours as when it does */
export function Bud({
  kind,
  close = false,
}: {
  kind: number;
  /** No room around it */ close?: boolean;
}) {
  const paint = PAINTS[kind % PAINTS.length] ?? PAINTS[0];
  return (
    <svg
      viewBox={close ? "-15 -32 30 49" : "-27 -36 54 56"}
      aria-hidden="true"
      className="block w-full overflow-visible"
    >
      <path d="M0 -31C13 -18 14 0 0 12C-14 0 -13 -18 0 -31Z" fill={paint.petal} />
      <path d="M0 -31C5 -18 5 -4 0 8C-5 -4 -5 -18 0 -31Z" fill={paint.back} opacity=".55" />
      <path
        d="M0 16C-13 13 -17 1 -14 -12C-9 -5 -4 0 0 6C4 0 9 -5 14 -12C17 1 13 13 0 16Z"
        fill={C.mark}
      />
    </svg>
  );
}
