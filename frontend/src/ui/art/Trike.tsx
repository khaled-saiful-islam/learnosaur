import { C, Dot, Eye, Leaf, Petals, Ring, Rosette } from "./paint";

const BACK = [
  [74, 70, -30],
  [92, 62, -16],
  [111, 57, -6],
  [130, 58, 6],
] as const;
const SPOTS = [
  [22, 82, 3],
  [32, 92, 3.4],
  [44, 100, 3.8],
  [30, 106, 3],
  [178, 84, 2.6],
  [184, 96, 2.6],
  [176, 100, 2.6],
] as const;
const TOES = [62, 70, 78, 134, 142, 150];
const FRILL = 360 / 14;

export const Trike = () => (
  <svg viewBox="0 0 260 190" aria-hidden="true" className="block w-full overflow-visible">
    <path d="M80 126h28v52q0 8-14 8t-14-8ZM152 126h28v52q0 8-14 8t-14-8Z" fill={C.inkDeep} />
    <path
      d="M4 58C14 84 34 88 56 78C80 54 112 48 138 54C182 60 198 96 190 138C184 148 170 152 158 153V178Q158 187 142 187T126 178V155C112 157 98 157 86 155V178Q86 187 70 187T54 178V148C20 134 2 104 4 58Z"
      fill={C.ink}
    />
    {BACK.map(([x, y, turn]) => (
      <Leaf key={x} x={x} y={y} turn={turn} size={0.5} c={C.verm} />
    ))}
    <Rosette x={98} y={106} r={27} count={10} petal={C.mint} heart={C.verm} seed={C.yolk} />
    <Ring x={98} y={106} radius={34} count={10} start={0.3} r={2.6} c={C.yolk} />
    <path d="M56 168h28M128 168h28" stroke={C.mint} strokeWidth="3" />
    {TOES.map((x) => (
      <Dot key={x} x={x} y={178} r={2.6} c={C.yolk} />
    ))}
    <Petals x={186} y={80} size={2.55} count={14} c={C.shell} />
    <Petals x={186} y={80} size={2.55} count={7} start={FRILL} c={C.verm} />
    <Petals x={186} y={80} size={2.1} count={14} start={FRILL / 2} c={C.yolk} />
    <Petals x={186} y={80} size={1.65} count={14} c={C.verm} />
    <Dot x={186} y={80} r={36} c={C.wine} />
    <Ring x={186} y={80} radius={55} count={14} start={0.224 - Math.PI / 2} r={2.4} c={C.wine} />
    <path
      d="M204 66Q222 42 234 8Q236 44 224 74ZM180 58Q196 34 200 0Q208 34 200 62Z"
      fill={C.shell}
    />
    <path
      d="M166 70C188 48 226 60 256 104C246 122 204 130 176 118C160 108 156 86 166 70Z"
      fill={C.ink}
    />
    <path d="M232 82Q246 72 252 52Q256 78 246 96Z" fill={C.shell} />
    <path
      d="M240 94C250 98 256 102 256 105C250 114 242 118 231 121C240 112 242 102 240 94Z"
      fill={C.yolk}
    />
    <Eye x={206} y={84} r={7.5} />
    {SPOTS.map(([x, y, r]) => (
      <Dot key={`${String(x)}-${String(y)}`} x={x} y={y} r={r} c={C.mint} />
    ))}
    <path
      d="M200 108C212 112 222 111 231 107"
      stroke={C.pink}
      strokeWidth="2.6"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);
