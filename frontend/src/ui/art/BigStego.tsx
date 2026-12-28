import { C, Dots, Drawing, Eye, Leaves, Petals, Ring, Rosette, Stroke } from "./paint";

const LEGS = {
  far: ["M106 100h28v42q0 8-14 8t-14-8Z", "M234 100h28v42q0 8-14 8t-14-8Z"],
  near: ["M74 96h32v46q0 8-16 8t-16-8Z", "M266 96h32v46q0 8-16 8t-16-8Z"],
};

type BigStegoProps = { isHappy: boolean; walks: boolean };

/** The big stegosaurus without its plates. They're made of words, so the game puts them on. */
export const BigStego = ({ isHappy, walks }: BigStegoProps) => (
  <Drawing size="400 150">
    {[LEGS.far, LEGS.near].map((legs, side) =>
      legs.map((d, i) => (
        <g
          key={d}
          className={walks ? "animate-step" : ""}
          style={{ animationDelay: `${String((side + i) % 2 ? -0.24 : 0)}s` }}
        >
          <path d={d} fill={side ? C.wine : C.plum} />
          {side === 1 && (
            <g transform={`translate(${i ? "266" : "74"} 0)`}>
              <path d="M0 130h32" stroke={C.yolk} strokeWidth="3" />
              <Dots
                c={C.pink}
                at={[
                  [7, 140, 2.4],
                  [16, 140, 2.4],
                  [25, 140, 2.4],
                ]}
              />
            </g>
          )}
        </g>
      )),
    )}
    <Leaves
      c={C.shell}
      at={[
        [14, 46, -66, 1],
        [26, 50, -34, 1],
        [8, 38, -98, 0.8],
      ]}
    />
    <path
      d="M2 34C16 58 34 62 52 48C92 16 146 5 192 6C244 7 292 20 322 46C340 40 374 44 391 64C401 79 388 92 362 94C338 96 320 93 306 88C296 104 280 114 262 118C214 128 150 128 108 116C60 110 14 84 2 34Z"
      fill={C.wine}
    />
    <Rosette x={186} y={66} r={36} count={12} petal={C.yolk} heart={C.verm} seed={C.shell} />
    <Petals x={186} y={66} size={0.66} count={12} start={15} c={C.pink} />
    <Ring x={186} y={66} radius={44} count={20} r={2.6} c={C.mint} />
    <Dots
      c={C.pink}
      at={[
        [22, 64, 2.6],
        [36, 74, 3.2],
        [52, 80, 3.6],
        [70, 82, 4],
        [92, 78, 4],
        [112, 70, 3.4],
        [262, 72, 3.4],
        [280, 78, 4],
        [298, 70, 3.4],
        [314, 62, 2.8],
      ]}
    />
    <Stroke d="M318 50Q326 70 316 88" c={C.yolk} width={3.4} />
    <Stroke d="M309 48Q317 69 307 88" c={C.verm} width={5} />
    <Eye x={360} y={62} r={7.5} />
    {isHappy ? (
      <Stroke d="M364 78C374 84 384 80 389 73" c={C.pink} width={3} />
    ) : (
      <Stroke d="M366 79C374 81 383 79 388 74" c={C.pink} />
    )}
  </Drawing>
);
