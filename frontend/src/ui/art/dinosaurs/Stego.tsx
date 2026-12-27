import { C, Dots, Drawing, Eye, Leaf, Leaves, Ring, Rosette, Stroke } from "../paint";

/** The plates on its back, from the tail to the neck. */
const PLATES = [
  [58, 94, -44, 0.62],
  [78, 72, -30, 0.86],
  [103, 57, -14, 1.06],
  [131, 52, 2, 1.12],
  [158, 61, 18, 0.96],
  [181, 80, 32, 0.72],
  [198, 96, 40, 0.48],
] as const;

export const Stego = () => (
  <Drawing size="260 190">
    <path d="M86 126h28v52q0 8-14 8t-14-8ZM162 122h28v56q0 8-14 8t-14-8Z" fill={C.plum} />
    {PLATES.map(([x, y, turn, size], i) => (
      <g
        key={x}
        transform={`translate(${String(x)} ${String(y)}) rotate(${String(turn)}) scale(${String(size)})`}
      >
        <path d="M0 8C20 -8 20 -28 0 -48C-20 -28 -20 -8 0 8Z" fill={i % 2 ? C.yolk : C.verm} />
        <Leaf x={0} y={-6} size={0.95} c={i % 2 ? C.verm : C.shell} />
      </g>
    ))}
    <Leaves
      c={C.shell}
      at={[
        [18, 104, -64, 1.35],
        [32, 108, -36, 1.3],
        [10, 94, -96, 1.05],
      ]}
    />
    <path
      d="M4 84C22 106 44 106 62 90C82 60 118 46 152 57C178 66 190 88 206 98C220 93 242 98 253 113C258 124 247 132 230 133C212 135 198 133 188 129C182 141 176 147 168 151V178Q168 187 152 187T136 178V155C118 158 104 157 92 154V178Q92 187 76 187T60 178V144C32 138 6 118 4 84Z"
      fill={C.wine}
    />
    <Rosette x={116} y={106} r={30} count={9} petal={C.yolk} heart={C.verm} seed={C.shell} />
    <Ring x={116} y={106} radius={37} count={12} start={0.2} r={2.6} c={C.pink} />
    <Dots
      c={C.pink}
      at={[
        [26, 114, 2.8],
        [38, 122, 3.4],
        [52, 126, 3.8],
        [52, 112, 3],
        [180, 104, 3.4],
        [192, 114, 3],
        [178, 118, 2.8],
      ]}
    />
    <path d="M62 168h28M138 168h28" stroke={C.yolk} strokeWidth="3" />
    <Dots
      c={C.pink}
      at={[
        [68, 178, 2.6],
        [76, 178, 2.6],
        [84, 178, 2.6],
        [144, 178, 2.6],
        [152, 178, 2.6],
        [160, 178, 2.6],
      ]}
    />
    <Eye x={226} y={112} r={7} />
    <Stroke d="M232 125C240 126 247 124 251 120" c={C.pink} />
  </Drawing>
);
