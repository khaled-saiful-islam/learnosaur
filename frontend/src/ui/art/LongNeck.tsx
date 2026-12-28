import { C, Dot, Dots, Eye, Leaf, Leaves, range, Ring, Petals, Rosette, Stroke } from "./paint";

/**
 * The long-neck in two parts, because a game moves its neck and head. The neck joins the body at
 * (146, 62), and the head at its own (0, 0).
 */
export const LongBody = () => (
  <>
    <path d="M36 130h34v62q0 10-17 10t-17-10ZM126 126h34v66q0 10-17 10t-17-10Z" fill={C.plumDeep} />
    <path
      d="M-170 34C-146 82 -96 98 -34 84C-6 40 34 18 84 16C146 14 186 44 184 98C182 132 158 152 126 158V192Q126 202 107 202T88 192V163C70 165 50 165 32 163V192Q32 202 13 202T-6 192V157C-80 160 -160 112 -170 34Z"
      fill={C.plum}
    />
    <Leaves
      c={C.verm}
      at={[
        [-18, 66, -44, 0.7],
        [2, 44, -34, 0.7],
        [26, 28, -22, 0.7],
        [52, 19, -12, 0.7],
        [80, 16, 0, 0.7],
        [108, 18, 10, 0.7],
      ]}
    />
    <Rosette x={68} y={92} r={46} count={12} petal={C.yolk} heart={C.verm} seed={C.shell} />
    <Petals x={68} y={92} size={1} count={12} start={15} c={C.pink} />
    <Rosette x={68} y={92} r={24} count={12} petal={C.wine} heart={C.verm} seed={C.shell} />
    <Ring x={68} y={92} radius={56} count={12} r={3.6} c={C.mint} />
    <Ring x={68} y={92} radius={56} count={12} start={Math.PI / 12} r={2.4} c={C.mint} />
    <Dots
      c={C.pink}
      at={[
        [-46, 106, 5],
        [-66, 105, 4.6],
        [-86, 101, 4.2],
        [-104, 95, 3.8],
        [-121, 86, 3.4],
        [-136, 75, 3],
        [-30, 126, 4.4],
        [-54, 124, 4],
        [-76, 119, 3.6],
      ]}
    />
    <path d="M-6 180h38M88 180h38" stroke={C.yolk} strokeWidth="3.4" />
    {[2, 13, 24, 96, 107, 118].map((x) => (
      <Dot key={x} x={x} y={191} r={3} c={C.pink} />
    ))}
  </>
);

/** How it feels about the last move */
export type Mood = "calm" | "puzzled" | "happy";

export const LongHead = ({ mood }: { mood: Mood }) => (
  <>
    <Leaf x={-8} y={-28} turn={-16} size={0.72} c={C.verm} />
    <Leaf x={6} y={-30} turn={6} size={0.72} c={C.yolk} />
    <path
      d="M-24 -23C-6 -38 30 -32 58 -12C70 -2 66 14 50 17L-8 23C-30 19 -36 -9 -24 -23Z"
      fill={C.plum}
    />
    <Stroke d={mood === "happy" ? "M10 8C24 20 42 18 57 4" : "M8 13C26 18 42 16 56 8"} c={C.pink} />
    {mood === "happy" ? (
      <Stroke d="M5 -9Q14 -21 23 -9" c={C.shell} width={4} />
    ) : (
      <Eye x={14} y={-12} r={8} />
    )}
    {mood === "puzzled" && <Stroke d="M4 -24Q14 -29 24 -23" c={C.pink} width={3.4} />}
    <Dot x={54} y={-5} r={2.4} c={C.pink} />
    {range(3).map((i) => (
      <Dot key={i} x={[-12, -14, -4][i] ?? 0} y={[-8, 4, 8][i] ?? 0} r={2.4} c={C.mint} />
    ))}
  </>
);
