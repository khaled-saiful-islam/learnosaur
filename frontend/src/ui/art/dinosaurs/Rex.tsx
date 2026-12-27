import { C, Dot, Dots, Drawing, Eye, Leaves, Ring, Rosette, Stroke } from "../paint";

const RIBS = [
  [112, 15],
  [126, 19],
  [140, 19],
  [154, 17],
  [168, 13],
] as const;

export const Rex = () => (
  <Drawing size="240 230">
    <path d="M112 176h26l6 38q16 0 20 12h-40l-16-34z" fill={C.vermDeep} />
    <path d="M150 86L214 80C212 98 186 108 154 104Z" fill={C.plum} />
    <path
      d="M4 112C10 138 34 154 66 142C70 112 84 92 98 82C84 64 86 44 98 32C120 8 200 8 226 34C236 52 232 72 218 78L160 86C172 118 168 164 138 194C134 200 126 204 118 207V214Q136 214 138 226H86V204C48 200 4 168 4 112Z"
      fill={C.verm}
    />
    <path d="M154 96C166 128 158 168 134 190C120 160 126 120 154 96Z" fill={C.shell} />
    {RIBS.map(([y, half], i) => (
      <Stroke
        key={y}
        d={`M${String(149 - i * 2.4 - half)} ${String(y)}q${String(half)} 9 ${String(half * 2)} 0`}
        c={C.rose}
        width={3}
      />
    ))}
    <Leaves
      c={C.plum}
      at={[
        [106, 34, -52, 0.72],
        [97, 50, -72, 0.72],
        [92, 68, -92, 0.72],
        [82, 96, -62, 0.72],
        [70, 118, -52, 0.72],
        [122, 20, -30, 0.72],
        [142, 14, -12, 0.72],
        [54, 144, -24, 0.72],
        [34, 140, 0, 0.72],
        [18, 128, 14, 0.72],
      ]}
    />
    <Rosette x={98} y={158} r={24} count={8} petal={C.yolk} heart={C.plum} seed={C.shell} />
    <Ring x={98} y={158} radius={29} count={8} start={0.39} r={2.6} c={C.shell} />
    <Dots
      c={C.yolk}
      at={[
        [116, 52, 3],
        [126, 64, 3],
        [134, 46, 3],
        [122, 38, 3],
      ]}
    />
    <Stroke d="M152 122C166 124 173 132 175 140M175 140l8-2M175 140l4 8" c={C.plum} width={6.5} />
    <path d="M168 85l6 10 7-11 6 9 7-11 6 8 7-10" fill={C.shell} />
    <Eye x={160} y={44} r={9.5} />
    <Dot x={217} y={42} r={3.2} c={C.plum} />
  </Drawing>
);
