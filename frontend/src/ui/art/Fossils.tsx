import type { ReactNode } from "react";
import { C, Dot, Dots, Eye, Leaves, Petals, range, Ring, Rosette, Stroke } from "./paint";

/** The colours of one creature. As a fossil it has only two: bone, and the dark rock behind it. */
type Paint = { body: string; trim: string; gem: string; line: string };
type Creature = { awake: Paint; Drawing: (props: { p: Paint; eye: ReactNode }) => ReactNode };

const BONE: Paint = { body: C.ray, trim: C.rose, gem: C.ray, line: C.plum };

/** A sleeping eye is one closed line. */
const Lid = ({ x, y }: { x: number; y: number }) => (
  <Stroke d={`M${String(x - 6)} ${String(y)}q6 5 12 0`} c={C.plum} width={3} />
);

const Ammonite: Creature = {
  awake: { body: C.yolk, trim: C.verm, gem: C.shell, line: C.plum },
  Drawing: ({ p, eye }) => (
    <>
      <Stroke d="M40 70C28 70 22 82 8 76" c={p.body} width={6} />
      <Stroke d="M42 78C30 82 24 93 10 90" c={p.body} width={6} />
      <Stroke d="M48 82C40 92 34 96 24 97" c={p.body} width={6} />
      <ellipse cx="42" cy="68" rx="19" ry="17" fill={p.body} />
      <circle cx="74" cy="52" r="41" fill={p.trim} />
      <Petals x={74} y={52} size={1.28} count={14} c={p.body} />
      <circle cx="74" cy="52" r="19" fill={p.trim} />
      <Ring x={74} y={52} radius={26} count={14} start={0.22} r={2.4} c={p.line} />
      <Stroke d="M74 52c0 -7 10 -7 10 2c0 12 -20 12 -20 -3c0 -17 29 -17 29 5" c={p.gem} width={4} />
      {eye}
    </>
  ),
};

const Trilobite: Creature = {
  awake: { body: C.mint, trim: C.ink, gem: C.verm, line: C.ink },
  Drawing: ({ p, eye }) => (
    <>
      {range(6).map((i) => (
        <Stroke key={i} d={`M${String(36 + i * 12)} 80q-3 9 -9 14`} c={p.body} width={5} />
      ))}
      <Stroke d="M20 46C12 34 14 22 4 18" c={p.body} width={4} />
      <path d="M12 82C14 46 40 28 66 29C94 31 112 54 115 84C94 92 34 92 12 82Z" fill={p.body} />
      {range(5).map((i) => (
        <Stroke
          key={i}
          d={`M${String(56 + i * 11)} ${String(33 + i * i * 2)}Q${String(68 + i * 10)} 60 ${String(58 + i * 11)} 86`}
          c={p.line}
          width={2.8}
        />
      ))}
      <path d="M12 82C12 48 34 32 52 31C46 52 48 70 52 88C34 88 20 86 12 82Z" fill={p.trim} />
      <Dots
        c={p.gem}
        at={[
          [66, 48, 3.4],
          [77, 53, 3.2],
          [87, 60, 3],
          [96, 68, 2.6],
          [66, 74, 3],
          [77, 76, 3],
          [87, 78, 2.6],
        ]}
      />
      {eye}
    </>
  ),
};

const Turtle: Creature = {
  awake: { body: C.pink, trim: C.plum, gem: C.verm, line: C.plum },
  Drawing: ({ p, eye }) => (
    <>
      <path d="M36 74C30 86 34 97 48 96L58 74ZM88 74C86 88 94 97 108 95L106 74Z" fill={p.trim} />
      <path d="M6 58C6 44 22 40 34 48L44 72H28C14 72 6 68 6 58Z" fill={p.trim} />
      <path d="M26 74C26 42 48 24 72 24C98 24 116 44 116 74Z" fill={p.body} />
      <Rosette x={71} y={54} r={25} count={9} petal={p.gem} heart={p.line} seed={p.body} />
      <Dots
        c={p.line}
        at={[
          [40, 64, 3],
          [46, 48, 3],
          [102, 64, 3],
          [97, 47, 3],
        ]}
      />
      <path d="M22 72H118q5 9 -7 10H30q-13 -1 -8 -10Z" fill={p.gem} />
      {range(8).map((i) => (
        <Dot key={i} x={34 + i * 11} y={77} r={2.2} c={p.body} />
      ))}
      {eye}
    </>
  ),
};

const Dragonfly: Creature = {
  awake: { body: C.verm, trim: C.lilac, gem: C.yolk, line: C.plum },
  Drawing: ({ p, eye }) => (
    <>
      <Leaves
        c={p.trim}
        at={[
          [50, 52, 18, 1.75],
          [50, 52, 52, 1.9],
          [50, 58, 126, 1.5],
          [50, 58, 160, 1.4],
        ]}
      />
      <Leaves
        c={p.line}
        at={[
          [55, 38, 18, 0.62],
          [66, 40, 52, 0.7],
          [63, 68, 126, 0.5],
          [55, 72, 160, 0.46],
        ]}
      />
      <Stroke d="M44 56C70 58 92 66 114 82" c={p.body} width={11} />
      {range(5).map((i) => (
        <Dot key={i} x={62 + i * 11} y={58.5 + i * i * 0.7 + i * 2.4} r={2.8} c={p.gem} />
      ))}
      <ellipse cx="42" cy="55" rx="15" ry="12" fill={p.body} />
      <circle cx="24" cy="54" r="15" fill={p.body} />
      {eye}
    </>
  ),
};

const Firstbird: Creature = {
  awake: { body: C.ink, trim: C.yolk, gem: C.verm, line: C.mint },
  Drawing: ({ p, eye }) => (
    <>
      <Leaves
        c={p.trim}
        at={[
          [84, 66, 66, 1.35],
          [84, 68, 84, 1.45],
          [84, 70, 102, 1.3],
        ]}
      />
      <Stroke
        d="M56 78v16M56 94l-9 2M56 94l7 3M70 78v16M70 94l-9 2M70 94l7 3"
        c={p.trim}
        width={4}
      />
      <path d="M4 38L24 28L26 44Z" fill={p.trim} />
      <path
        d="M20 36C20 18 46 16 50 34C54 44 74 42 90 62C84 82 58 88 44 74C34 64 38 52 32 48C24 48 20 44 20 36Z"
        fill={p.body}
      />
      <Leaves
        c={p.gem}
        at={[
          [52, 58, 62, 1.1],
          [52, 62, 84, 1.25],
          [52, 66, 106, 1.1],
          [38, 22, -14, 0.5],
          [44, 24, 14, 0.5],
        ]}
      />
      <Dots
        c={p.line}
        at={[
          [44, 46, 2.4],
          [48, 54, 2.4],
          [46, 64, 2.4],
        ]}
      />
      {eye}
    </>
  ),
};

/** Where each one's eye is */
const CREATURES: (Creature & { eye: { x: number; y: number; r: number } })[] = [
  { ...Ammonite, eye: { x: 36, y: 64, r: 8 } },
  { ...Turtle, eye: { x: 19, y: 55, r: 7 } },
  { ...Dragonfly, eye: { x: 21, y: 52, r: 8 } },
  { ...Trilobite, eye: { x: 30, y: 62, r: 8.5 } },
  { ...Firstbird, eye: { x: 34, y: 32, r: 7.5 } },
];

type FossilProps = {
  /** Any number: they come round again. */
  kind: number;
  /** stone: asleep in the rock. waking: its colours are painted on. awake: as it lives. */
  state: "stone" | "waking" | "awake";
};

/** Something small that has slept in the rock for a very long time */
export function Fossil({ kind, state }: FossilProps) {
  const creature = CREATURES[kind % CREATURES.length];
  if (!creature) return null;
  const { awake, eye, Drawing } = creature;
  return (
    <svg
      viewBox="0 0 120 100"
      aria-hidden="true"
      data-testid="fossil"
      className="block w-full overflow-visible"
    >
      {state !== "awake" && <Drawing p={BONE} eye={<Lid {...eye} />} />}
      {state !== "stone" && (
        <g className={state === "waking" ? "animate-paint [animation-delay:0.45s]" : ""}>
          <Drawing p={awake} eye={<Eye {...eye} />} />
        </g>
      )}
    </svg>
  );
}
