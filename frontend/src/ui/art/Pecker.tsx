import type { Mood } from "./LongNeck";
import { C, Dot, Dots, Eye, Leaf, Leaves, Rosette, Stroke } from "./paint";

/** From the tip of its beak to its feet, so a game can stand it on something */
export const PECKER_FEET = { x: 92, y: 78 };

const WING = { fill: C.lilac, stroke: C.plum, strokeWidth: 3.5, strokeLinejoin: "round" } as const;

/**
 * A small pterosaur that looks for fossils and pecks at the rock. The tip of its beak is at its own
 * (0, 0), and it looks to the left.
 */
export const Pecker = ({ mood, flying }: { mood: Mood; flying: boolean }) => (
  <>
    {!flying && (
      <Stroke
        d="M88 58v18M88 76l-8 3M88 76l7 3M100 56v20M100 76l-8 3M100 76l7 3"
        c={C.verm}
        width={4}
      />
    )}
    {flying ? (
      <g className="animate-flap" style={{ transformOrigin: "96px 26px" }}>
        <path
          d="M86 26C92 -8 118 -44 164 -52C156 -38 158 -26 164 -14C150 -14 142 -6 140 6C130 4 120 12 112 34Z"
          {...WING}
        />
        <Dots
          c={C.verm}
          at={[
            [146, -38, 3.4],
            [132, -28, 3.4],
            [121, -16, 3.4],
            [146, -24, 2.8],
          ]}
        />
      </g>
    ) : (
      <Leaf x={98} y={18} turn={114} size={2.1} c={C.plum} />
    )}
    <path
      d="M48 -14C62 -22 74 -12 74 0C74 8 84 10 98 14C122 20 138 38 150 58C124 66 92 64 80 48C72 38 66 22 58 14C46 14 42 -6 48 -14Z"
      fill={C.mint}
    />
    <path d="M0 0L52 -13L54 11Z" fill={C.yolk} />
    <Stroke d="M6 0.6L50 1" c={C.plum} width={2} />
    <Leaf x={64} y={-14} turn={58} size={1.15} c={C.verm} />
    <Leaf x={60} y={-16} turn={30} size={0.85} c={C.pink} />
    {!flying && (
      <>
        <path d="M84 20C104 12 128 28 150 60C126 56 96 58 84 20Z" {...WING} />
        <Leaves
          c={C.plum}
          at={[
            [100, 26, 122, 0.62],
            [110, 34, 124, 0.62],
            [120, 43, 128, 0.62],
          ]}
        />
      </>
    )}
    {flying && (
      <Rosette x={100} y={40} r={14} count={8} petal={C.verm} heart={C.plum} seed={C.shell} />
    )}
    <Dot x={74} y={24} r={2.4} c={C.verm} />
    <Dot x={78} y={34} r={2.4} c={C.verm} />
    {mood === "happy" ? (
      <Stroke d="M53 -2Q59 -10 65 -2" c={C.plum} width={3.4} />
    ) : (
      <Eye x={58} y={-2} r={7} />
    )}
    {mood === "puzzled" && <Stroke d="M50 -11Q57 -16 65 -11" c={C.plum} width={3} />}
  </>
);
