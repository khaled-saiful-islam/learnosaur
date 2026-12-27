import { C, Dot, Dots, Drawing, Eye, Leaves, Ring, Rosette, Stroke } from "../paint";

const LINE = { fill: C.lilac, stroke: C.plum, strokeWidth: 4, strokeLinejoin: "round" } as const;

export const Ptero = () => (
  <Drawing size="260 200">
    <path
      d="M138 92C156 52 200 26 254 32C240 50 236 66 240 88C222 82 206 90 200 106C184 100 162 106 146 126Z"
      {...LINE}
    />
    <path
      d="M122 96C100 58 54 38 6 46C22 62 28 78 25 100C44 92 58 98 66 114C82 104 102 108 116 130Z"
      {...LINE}
    />
    <Leaves
      c={C.plum}
      at={[
        [112, 100, -52, 1.5],
        [104, 106, -70, 1.7],
        [100, 114, -92, 1.4],
        [150, 98, 48, 1.5],
        [157, 104, 66, 1.7],
        [160, 112, 88, 1.3],
      ]}
    />
    <Dots
      c={C.verm}
      at={[
        [30, 58, 3.6],
        [46, 60, 3.6],
        [61, 66, 3.6],
        [38, 74, 3],
        [39, 88, 3],
        [229, 44, 3.6],
        [213, 46, 3.6],
        [198, 53, 3.6],
        [226, 60, 3],
        [226, 74, 3],
      ]}
    />
    <Stroke
      d="M122 166l-7 18M140 166l7 18M115 184l-8 3M115 184l2 8M147 184l8 3M147 184l-2 8"
      c={C.plum}
      width={5}
    />
    <path
      d="M110 92C116 74 146 72 154 92C162 122 152 150 131 174C110 150 102 122 110 92Z"
      fill={C.plum}
    />
    <Rosette x={132} y={122} r={21} count={8} petal={C.yolk} heart={C.verm} seed={C.shell} />
    <Ring x={132} y={122} radius={18} count={8} start={0.39} r={2} c={C.pink} />
    <path
      d="M118 92C112 70 112 54 122 44C112 38 98 26 88 8C110 14 134 22 148 30C164 34 176 46 218 66C190 72 164 72 150 70C146 78 146 86 148 94Z"
      fill={C.plum}
    />
    <path d="M160 52C180 56 200 62 218 66C196 71 176 72 158 70Z" fill={C.yolk} />
    <Leaves
      c={C.verm}
      at={[
        [126, 36, -64, 0.9],
        [118, 28, -50, 0.7],
      ]}
    />
    <Eye x={143} y={48} r={7.5} />
    <Dot x={128} y={62} r={2.4} c={C.pink} />
    <Dot x={132} y={74} r={2.4} c={C.pink} />
    <Stroke d="M158 62C174 65 190 67 206 67" c={C.plum} width={2.4} />
  </Drawing>
);
