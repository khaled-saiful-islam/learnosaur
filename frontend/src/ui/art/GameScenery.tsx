import { useId } from "react";
import { C, Dot, Leaf, range } from "./paint";
import { Hills, Patterns, Sun } from "./Scenery";
import { CRATER, Volcano } from "./Volcano";

const HILLS = {
  far: "M0 520C180 430 330 480 520 540C700 590 800 570 930 540C1110 460 1290 470 1440 510V700H0Z",
  near: "M0 610C200 540 420 560 640 600C860 640 1120 540 1440 590V700H0Z",
};
/** Lower than in the children's valley: here an egg hangs above it. */
const LOWER = 92;
const COLOURS = [C.yolk, C.verm, C.pink, C.shell, C.mint, C.lilac];

/** Where each petal flies: to the side, up, how far it turns, and when it starts. */
const PETALS = range(54).map((i) => {
  // Looks like chance, but it's the same each time, so nothing jumps when React draws again.
  const chance = (n: number) => Math.abs(Math.sin((i + 1) * n) * 1000) % 1;
  return {
    x: (chance(12.9) - 0.5) * 1500,
    y: -260 - chance(78.2) * 330,
    turn: (chance(37.7) - 0.5) * 1400,
    size: 0.8 + chance(93.9) * 0.9,
    late: chance(45.1) * 1.1,
  };
});

/** When a game is over the volcano throws flowers. It happens once. */
const Petals = () => (
  <g transform={`translate(${String(CRATER.x)} ${String(CRATER.y + LOWER)})`}>
    {PETALS.map(({ x, y, turn, size, late }, i) => (
      <g
        key={i}
        className="animate-erupt motion-reduce:hidden"
        style={{
          ["--x" as string]: `${String(x)}px`,
          ["--y" as string]: `${String(y)}px`,
          ["--turn" as string]: `${String(turn)}deg`,
          animationDelay: `${String(late)}s`,
        }}
      >
        <Leaf x={0} y={15} size={size} c={COLOURS[i % COLOURS.length] ?? C.yolk} />
        <Dot x={0} y={6} r={2} c={C.wine} />
      </g>
    ))}
  </g>
);

type GameSceneryProps = {
  /** From 0 to 1. The sun comes up as the game goes on. */
  sunUp: number;
  party: boolean;
};

/** The valley where every game happens, from its sky down to its near hill. */
export function GameScenery({ sunUp, party }: GameSceneryProps) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 1440 700"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className="block h-[clamp(300px,48.6vw,700px)] w-full overflow-visible"
    >
      <Patterns id={id} />
      <g
        className="transition-transform duration-1000 ease-out"
        style={{ transform: `translateY(${String(Math.round((1 - sunUp) * 330))}px)` }}
      >
        <Sun x={430} y={250} r={104} />
      </g>
      <g transform={`translate(0 ${String(LOWER)})`}>
        <Volcano />
      </g>
      {party && <Petals />}
      <Hills id={id} {...HILLS} />
    </svg>
  );
}
