import { useId, type ReactNode } from "react";
import type { Level, Subject } from "../../features/games/content";
import { across, CRACK, EGG_SHAPE, Hatchling } from "./Egg";
import { C, Dot, Leaf, range, Ring, Rosette } from "./paint";

/** One painted row around the shell, at height `y` */
type Row = (props: { y: number; c: string }) => ReactNode;

const Beads: Row = ({ y, c }) => across(9).map((x) => <Dot key={x} x={x} y={y} r={2.2} c={c} />);
const Scallops: Row = ({ y, c }) =>
  across(13).map((x) => (
    <path key={x} d={`M${String(x - 6.5)} ${String(y)}a6.5 6.5 0 0 0 13 0Z`} fill={c} />
  ));
const Peaks: Row = ({ y, c }) =>
  across(12).map((x) => <path key={x} d={`M${String(x - 6)} ${String(y)}l6 -10l6 10Z`} fill={c} />);
const Gems: Row = ({ y, c }) =>
  across(13).map((x) => (
    <path key={x} d={`M${String(x)} ${String(y - 6)}l5 6l-5 6l-5 -6Z`} fill={c} />
  ));
const Buds: Row = ({ y, c }) =>
  across(11).map((x) => <Leaf key={x} x={x} y={y + 5} size={0.36} c={c} />);

const gem = (x: number, y: number, r: number) =>
  `M${String(x)} ${String(y - r)}l${String(r)} ${String(r)}l${String(-r)} ${String(r)}l${String(-r)} ${String(-r)}Z`;

const Flower = () => (
  <>
    <Rosette x={50} y={69} r={24} count={8} petal={C.verm} heart={C.ink} seed={C.yolk} />
    <Ring x={50} y={69} radius={21} count={8} start={Math.PI / 8} r={2.4} c={C.shell} />
  </>
);
const Tulip = () => (
  <>
    <path d="M50 94C50 78 50 74 50 66" stroke={C.plum} strokeWidth="3" />
    <Leaf x={50} y={90} turn={-62} size={0.72} c={C.plum} />
    <Leaf x={50} y={90} turn={62} size={0.72} c={C.plum} />
    <path d="M50 74C34 74 30 60 32 46L42 55L50 43L58 55L68 46C70 60 66 74 50 74Z" fill={C.shell} />
    <Leaf x={50} y={71} size={0.6} c={C.pink} />
  </>
);
const Branch = () => (
  <>
    <path d="M50 96V46" stroke={C.ink} strokeWidth="2.6" />
    {[
      { y: 92, size: 0.8 },
      { y: 79, size: 0.72 },
      { y: 66, size: 0.58 },
    ].map(({ y, size }) => (
      <g key={y}>
        <Leaf x={50} y={y} turn={-58} size={size} c={C.ink} />
        <Leaf x={50} y={y} turn={58} size={size} c={C.ink} />
      </g>
    ))}
    <Leaf x={50} y={52} size={0.5} c={C.ink} />
    <Dot x={29} y={70} r={3} c={C.verm} />
    <Dot x={71} y={70} r={3} c={C.verm} />
    <Dot x={35} y={53} r={3} c={C.verm} />
    <Dot x={65} y={53} r={3} c={C.verm} />
  </>
);
const Diamonds = () => (
  <>
    <path d={gem(50, 69, 25)} fill={C.plum} />
    <path d={gem(50, 69, 18)} fill={C.shell} />
    <path d={gem(50, 69, 12)} fill={C.verm} />
    <path d={gem(50, 69, 5)} fill={C.plum} />
    <path d={gem(27, 51, 6) + gem(73, 51, 6) + gem(27, 87, 6) + gem(73, 87, 6)} fill={C.plum} />
  </>
);
const Sunrise = () => (
  <>
    {range(9).map((i) => (
      <Leaf key={i} x={50} y={76} turn={-88 + i * 22} size={1} c={C.yolk} />
    ))}
    <Dot x={50} y={76} r={13} c={C.verm} />
    <path d="M4 94L24 66L38 82L50 68L64 84L78 64L98 94Z" fill={C.plum} />
  </>
);

type Paint = { base: string; a: string; b: string; Band: Row; Edge: Row; Motif: () => ReactNode };

/** Each subject has its own colour and its own motif, so colour is never the only clue. */
export const SHELLS: Record<Subject, Paint> = {
  maths: { base: C.yolk, a: C.verm, b: C.ink, Band: Beads, Edge: Peaks, Motif: Flower },
  english: { base: C.verm, a: C.shell, b: C.plum, Band: Beads, Edge: Scallops, Motif: Tulip },
  science: { base: C.mint, a: C.ink, b: C.verm, Band: Buds, Edge: Beads, Motif: Branch },
  computing: { base: C.lilac, a: C.plum, b: C.verm, Band: Gems, Edge: Gems, Motif: Diamonds },
  humanities: { base: C.pink, a: C.plum, b: C.yolk, Band: Peaks, Edge: Scallops, Motif: Sunrise },
};

const Line = ({ y, c }: { y: number; c: string }) => (
  <path d={`M0 ${String(y)}H100`} stroke={c} strokeWidth="1.6" />
);

const Label = ({ children }: { children: string }) => (
  <>
    <rect x="4" y="46" width="92" height="46" fill={C.shell} />
    <path d="M4 51H96M4 87H96" stroke={C.verm} strokeWidth="1.6" />
    <text x="50" y="80.5" textAnchor="middle" fontSize="33" fill={C.ink} className="font-display">
      {children}
    </text>
  </>
);

/** What makes a game's egg look the way it does, on every screen */
export type EggLook = { subject: Subject; level?: Level };

type GameEggProps = EggLook & {
  /** New is whole, played is cracked, and three stars means it has hatched. */
  state?: "whole" | "cracked" | "hatched";
  /** A few letters or a number, painted on the shell. Four at most, or they don't fit. */
  label?: string;
};

/** A game's own egg. One painted band is easy, two is medium, and dark ends are advanced. */
export function GameEgg({ subject, level = "medium", state = "whole", label }: GameEggProps) {
  const id = useId();
  const { base, a, b, Band, Edge, Motif } = SHELLS[subject];
  const shell = (
    <g clipPath={`url(#${id}egg)`}>
      <rect width="100" height="122" fill={base} />
      {level === "advanced" && (
        <>
          <path d="M0 0H100V22H0ZM0 110H100V122H0Z" fill={b} />
          <Beads y={15} c={base} />
        </>
      )}
      <Band y={30} c={a} />
      <Line y={23} c={b} />
      {level !== "easy" && (
        <>
          <Line y={36.5} c={b} />
          <Edge y={108} c={b} />
          <Line y={98} c={b} />
        </>
      )}
      {label === undefined ? <Motif /> : <Label>{label}</Label>}
      <path d="M72 -4C104 44 96 104 40 126L112 126V-4Z" fill={C.plum} opacity=".13" />
      {state === "cracked" && (
        <path
          d="M100 42L80 50L70 40L57 54L47 44L36 56"
          fill="none"
          stroke={C.plum}
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </g>
  );
  return (
    <svg
      viewBox="0 -8 100 130"
      aria-hidden="true"
      data-testid="game-egg"
      data-state={state}
      className="block w-full overflow-visible"
    >
      <defs>
        <clipPath id={`${id}egg`}>
          <path d={EGG_SHAPE} />
        </clipPath>
        <clipPath id={`${id}low`}>
          <path d={CRACK} />
        </clipPath>
      </defs>
      {state === "hatched" ? (
        <>
          <Hatchling />
          <g clipPath={`url(#${id}low)`}>{shell}</g>
        </>
      ) : (
        shell
      )}
    </svg>
  );
}
