import { motion, useTransform, type MotionValue } from "motion/react";
import { useId } from "react";
import { C, Dot, Leaf, Petals, range } from "../../../../ui/art/paint";

type At = { x: number; y: number };

const Tuft = ({ x, y, c, size = 1 }: At & { c: string; size?: number }) =>
  [-46, -16, 16, 46].map((turn) => <Leaf key={turn} x={x} y={y} turn={turn} size={size} c={c} />);

const Mushroom = ({ x, y }: At) => (
  <g transform={`translate(${String(x)} ${String(y)})`}>
    <path d="M-5 0C-3 -8 -4 -14 -5 -18H5C4 -14 3 -8 5 0Z" fill={C.shell} />
    <path d="M-19 -16C-17 -32 17 -32 19 -16C10 -12 -10 -12 -19 -16Z" fill={C.verm} />
    <Dot x={-8} y={-21} r={2.6} c={C.shell} />
    <Dot x={2} y={-24} r={2.6} c={C.shell} />
    <Dot x={10} y={-19} r={2.2} c={C.shell} />
  </g>
);

const Daisy = ({ x, y, tall, c }: At & { tall: number; c: string }) => (
  <>
    <path d={`M${String(x)} ${String(y)}v${String(-tall)}`} stroke={C.mark} strokeWidth="2.6" />
    <Petals x={x} y={y - tall} size={0.36} count={7} c={c} />
    <Dot x={x} y={y - tall} r={3.4} c={C.wine} />
  </>
);

/** Far away it goes by slowly, and close by it goes by fast. That's what makes it a run. */
const BANDS = {
  far: {
    speed: 0.45,
    tile: 520,
    height: 60,
    things: (
      <>
        <Tuft x={60} y={58} c={C.grass} size={1.3} />
        <Tuft x={236} y={58} c={C.far} size={0.8} />
        <Daisy x={330} y={58} tall={30} c={C.pink} />
        <Daisy x={348} y={58} tall={20} c={C.lilac} />
        <Tuft x={452} y={58} c={C.grass} size={1.5} />
      </>
    ),
  },
  near: {
    speed: 1,
    tile: 640,
    height: 50,
    things: (
      <>
        <Tuft x={50} y={46} c={C.mark} size={0.9} />
        <Mushroom x={190} y={46} />
        <Mushroom x={218} y={48} />
        <Daisy x={330} y={46} tall={22} c={C.yolk} />
        <ellipse cx="436" cy="42" rx="26" ry="7" fill={C.hill} />
        <ellipse cx="428" cy="40" rx="14" ry="3.5" fill={C.grass} />
        <Tuft x={540} y={46} c={C.grass} size={1.2} />
        {range(4).map((i) => (
          <Dot key={i} x={96 + i * 148} y={34 - (i % 2) * 12} r={2.4} c={C.grass} />
        ))}
      </>
    ),
  },
};

type MeadowProps = {
  run: MotionValue<number>;
  band: keyof typeof BANDS;
  /** Where its plants stand, from the bottom of the stage */
  bottom: number;
};

/** Plants along the way. They go by while the dinosaur runs, and come round again. */
export function Meadow({ run, band, bottom }: MeadowProps) {
  const id = useId();
  const { speed, tile, height, things } = BANDS[band];
  const transform = useTransform(run, (far) => `translateX(${String(-((far * speed) % tile))}px)`);
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -z-10 overflow-hidden"
      style={{ bottom, height }}
    >
      <motion.svg
        className="block h-full max-w-none"
        style={{ width: `calc(100% + ${String(tile)}px)`, transform }}
      >
        <defs>
          <pattern id={id} width={tile} height={height} patternUnits="userSpaceOnUse">
            {things}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </motion.svg>
    </div>
  );
}
