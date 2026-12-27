import { C, Dot, Dots, Drawing, Eye, Leaves, Petals, Ring, Rosette, Stroke } from "../paint";

const SHELL = "M40 122C38 66 88 34 132 36C180 38 214 72 212 122C190 134 62 134 40 122Z";

export const Ankylo = () => (
  <Drawing size="260 170">
    <path d="M94 116h28v42q0 8-14 8t-14-8ZM170 116h28v42q0 8-14 8t-14-8Z" fill={C.plum} />
    <Stroke d="M58 116C42 118 28 106 24 88" c={C.vermDeep} width={15} />
    <Petals x={23} y={76} size={0.8} count={9} c={C.yolk} />
    <Dot x={23} y={76} r={15} c={C.vermDeep} />
    <Ring x={23} y={76} radius={9} count={7} r={2.2} c={C.pink} />
    <Dot x={23} y={76} r={3.4} c={C.yolk} />
    <path d="M66 112h34v47q0 9-17 9t-17-9ZM144 112h34v47q0 9-17 9t-17-9Z" fill={C.vermDeep} />
    <path
      d="M192 98C200 78 236 74 252 96C260 112 248 128 226 130C206 132 190 122 192 98Z"
      fill={C.vermDeep}
    />
    <Leaves
      c={C.shell}
      at={[
        [206, 90, -36, 0.8],
        [218, 83, -12, 0.8],
        [44, 104, -78, 0.8],
        [52, 82, -60, 0.8],
        [67, 62, -44, 0.8],
        [88, 47, -26, 0.8],
        [111, 39, -12, 0.8],
        [136, 37, 2, 0.8],
        [160, 42, 16, 0.8],
        [182, 55, 34, 0.8],
        [199, 74, 52, 0.8],
      ]}
    />
    <path d={SHELL} fill={C.pink} />
    <path d="M40 116C62 128 190 128 212 116V122C190 136 62 136 40 122Z" fill={C.verm} />
    <Rosette x={126} y={84} r={30} count={10} petal={C.verm} heart={C.plum} seed={C.yolk} />
    <Ring x={126} y={84} radius={37} count={14} r={2.8} c={C.plum} />
    <Leaves
      c={C.wine}
      at={[
        [66, 110, 0, 0.8],
        [66, 110, -58, 0.62],
        [66, 110, 58, 0.62],
        [186, 110, 0, 0.8],
        [186, 110, -58, 0.62],
        [186, 110, 58, 0.62],
      ]}
    />
    <path d="M68 150h30M146 150h30" stroke={C.yolk} strokeWidth="3" />
    <Dots
      c={C.pink}
      at={[
        [75, 159, 2.6],
        [83, 159, 2.6],
        [91, 159, 2.6],
        [153, 159, 2.6],
        [161, 159, 2.6],
        [169, 159, 2.6],
      ]}
    />
    <Eye x={228} y={99} r={7.5} />
    <Dot x={249} y={102} r={2.2} c={C.pink} />
    <Stroke d="M228 118C238 119 246 117 251 112" c={C.pink} />
  </Drawing>
);
