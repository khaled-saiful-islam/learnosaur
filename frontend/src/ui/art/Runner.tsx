import type { Mood } from "./LongNeck";
import { C, Dot, Dots, Eye, Leaves, Ring, Rosette, Stroke } from "./paint";

export type Pose = "stand" | "run" | "leap";

/** How far each leg swings: the near one, then the far one. */
const SWING: Record<Pose, [number, number]> = { stand: [6, -10], run: [0, 0], leap: [-58, 46] };

const Leg = ({
  turn,
  running,
  late,
  c,
}: {
  turn: number;
  running: boolean;
  late: boolean;
  c: string;
}) => (
  <g transform="translate(2 -48)">
    <g
      className={running ? "animate-stride" : "transition-transform duration-150"}
      style={{
        transform: running ? undefined : `rotate(${String(turn)}deg)`,
        animationDelay: late ? "-0.17s" : undefined,
      }}
    >
      <path d="M-14 -8C-17 12 -6 26 6 24C16 14 16 -6 6 -14Z" fill={c} />
      <Stroke d="M4 20L-5 34L1 46" c={c} width={6.5} />
      <Stroke d="M0 46H13" c={c} width={5} />
    </g>
  </g>
);

/**
 * A small, fast dinosaur, about 170 wide and 122 high. It stands on its own (0, 0) and looks to
 * the right.
 */
export function Runner({ pose, mood }: { pose: Pose; mood: Mood }) {
  const [near, far] = SWING[pose];
  const running = pose === "run";
  return (
    <>
      <Leg turn={far} running={running} late c={C.rose} />
      <g className={running ? "animate-trot" : ""}>
        <Leaves
          c={C.verm}
          at={[
            [30, -104, -38, 0.66],
            [23, -92, -54, 0.66],
            [12, -83, -40, 0.66],
            [-4, -79, -22, 0.66],
            [-20, -78, -14, 0.62],
            [-36, -78, -14, 0.56],
            [-52, -80, -16, 0.5],
          ]}
        />
        <path
          d="M-98 -94C-74 -74 -48 -80 -28 -80C-8 -84 12 -80 22 -90C28 -98 28 -110 38 -117C50 -125 68 -121 84 -109C90 -102 86 -96 76 -95L58 -94C51 -90 51 -80 47 -67C41 -46 20 -37 0 -37C-20 -37 -36 -45 -48 -56C-66 -64 -86 -76 -98 -94Z"
          fill={C.pink}
        />
        <Rosette x={2} y={-60} r={19} count={9} petal={C.verm} heart={C.plum} seed={C.yolk} />
        <Ring x={2} y={-60} radius={23} count={9} start={0.35} r={2} c={C.wine} />
        <Dots
          c={C.wine}
          at={[
            [-34, -66, 2.8],
            [-46, -68, 2.5],
            [-58, -72, 2.2],
            [-69, -77, 2],
            [35, -88, 2.4],
            [38, -78, 2.4],
            [36, -100, 2.2],
          ]}
        />
        <Stroke d="M36 -62C44 -58 48 -54 48 -48M48 -48l5 -2M48 -48l2 5" c={C.wine} width={4} />
        <Stroke
          d={
            mood === "happy" ? "M58 -101C66 -97 76 -98 83 -104" : "M60 -100C68 -99 76 -100 82 -103"
          }
          c={C.plum}
        />
        {mood === "happy" ? (
          <Stroke d="M49 -108Q55 -116 61 -108" c={C.plum} width={3.4} />
        ) : (
          <Eye x={55} y={-108} r={6.6} />
        )}
        {mood === "puzzled" && <Stroke d="M47 -117Q54 -122 62 -117" c={C.plum} width={2.8} />}
        <Dot x={79} y={-107} r={1.8} c={C.plum} />
      </g>
      <Leg turn={near} running={running} late={false} c={C.pink} />
    </>
  );
}
