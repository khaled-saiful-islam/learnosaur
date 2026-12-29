import type { ReactNode } from "react";
import type { Subject } from "../../features/games/content";
import { across, C, Dot, Leaf, range, Ring, Rosette, Stroke } from "./paint";

/** One painted row around the shell, at height `y` */
type Row = (props: { y: number; c: string }) => ReactNode;

/** The small shapes of Year 1: round, three corners, four corners */
const Shapes: Row = ({ y, c }) =>
  across(10.4).map((x, i) => {
    if (i % 3 === 0) return <Dot key={x} x={x} y={y} r={3} c={c} />;
    const d = i % 3 === 1 ? "l3.8 6.6h-7.6Z" : "m-3 .4h6v6h-6Z";
    return <path key={x} d={`M${String(x)} ${String(y - 3.4)}${d}`} fill={c} />;
  });
/** Joined-up writing */
const Loops: Row = ({ y, c }) => (
  <path
    d={`M-8 ${String(y + 3)}${"c7 0 9 -8 5.5 -8s-1.5 8 5.5 8".repeat(11)}`}
    stroke={c}
    strokeWidth="1.9"
    fill="none"
  />
);
const Buds: Row = ({ y, c }) =>
  across(11).map((x) => <Leaf key={x} x={x} y={y + 5} size={0.36} c={c} />);
/** Squares on a grid, like the dots of a screen */
const Pixels: Row = ({ y, c }) =>
  range(27).map((i) => (
    <rect key={i} x={i * 4 - 3} y={y - 4 + (i % 2) * 4} width="4" height="4" fill={c} />
  ));
const Waves: Row = ({ y, c }) =>
  [y - 2.6, y + 2.6].map((at) => (
    <path
      key={at}
      d={`M-4 ${String(at)}${"q4.5 -5 9 0t9 0".repeat(6)}`}
      stroke={c}
      strokeWidth="2"
      fill="none"
    />
  ));

const Beads: Row = ({ y, c }) => across(9).map((x) => <Dot key={x} x={x} y={y} r={2.2} c={c} />);
const Scallops: Row = ({ y, c }) =>
  across(13).map((x) => (
    <path key={x} d={`M${String(x - 6.5)} ${String(y)}a6.5 6.5 0 0 0 13 0Z`} fill={c} />
  ));
const Peaks: Row = ({ y, c }) =>
  across(12).map((x) => <path key={x} d={`M${String(x - 6)} ${String(y)}l6 -10l6 10Z`} fill={c} />);

/** The app's own flower, for an egg that isn't a game yet */
const Flower = () => (
  <>
    <Rosette x={50} y={69} r={24} count={8} petal={C.verm} heart={C.ink} seed={C.yolk} />
    <Ring x={50} y={69} radius={21} count={8} start={Math.PI / 8} r={2.4} c={C.shell} />
  </>
);

/** Four tiles: plus, minus, times and shared by */
const Sums = () => (
  <>
    <rect x="25" y="44" width="24" height="24" rx="5" fill={C.verm} />
    <rect x="51" y="44" width="24" height="24" rx="5" fill={C.ink} />
    <rect x="25" y="70" width="24" height="24" rx="5" fill={C.ink} />
    <rect x="51" y="70" width="24" height="24" rx="5" fill={C.verm} />
    <Stroke d="M37 49.5V62.5M30.5 56H43.5" c={C.shell} width={4} />
    <Stroke d="M56.5 56H69.5" c={C.shell} width={4} />
    <Stroke d="M32.4 77.4L41.6 86.6M41.6 77.4L32.4 86.6" c={C.shell} width={4} />
    <Stroke d="M56.5 82H69.5" c={C.shell} width={4} />
    <Dot x={63} y={76} r={2.4} c={C.shell} />
    <Dot x={63} y={88} r={2.4} c={C.shell} />
  </>
);

/** An open book with a large and a small letter */
const Letters = () => (
  <>
    <path
      d="M50 53C40 45 26 44 14 47V91C26 88 40 89 50 97C60 89 74 88 86 91V47C74 44 60 45 50 53Z"
      fill={C.plum}
    />
    <path d="M48.6 53C40 47 29 46.5 18 48.500V86C29 84 40 85 48.6 91Z" fill={C.shell} />
    <path d="M51.4 53C60 47 71 46.5 82 48.500V86C71 84 60 85 51.4 91Z" fill={C.shell} />
    <g fill={C.plum} fontSize="27" textAnchor="middle" className="font-display">
      <text x="33.5" y="78">
        A
      </text>
      <text x="66.5" y="78">
        a
      </text>
    </g>
  </>
);

/** A flask that bubbles over */
const Flask = () => (
  <>
    <path d="M43 45H57V59L73 88C75.5 93 73 96 68 96H32C27 96 24.5 93 27 88L43 59Z" fill={C.shell} />
    <path
      d="M36.5 71C41 67 45.5 74 50 71C54.5 68 59 74 63.5 71L73 88C75.5 93 73 96 68 96H32C27 96 24.5 93 27 88Z"
      fill={C.verm}
    />
    <path
      d="M43 45V59L27 88C24.5 93 27 96 32 96H68C73 96 75.5 93 73 88L57 59V45M39 45H61"
      stroke={C.ink}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <Dot x={42} y={84} r={4} c={C.yolk} />
    <Dot x={55} y={80} r={2.8} c={C.shell} />
    <Dot x={59} y={89} r={3.2} c={C.yolk} />
    <Leaf x={24} y={74} turn={-24} size={0.7} c={C.ink} />
    <Leaf x={76} y={74} turn={24} size={0.7} c={C.ink} />
  </>
);

/** A friendly robot */
const Robot = () => (
  <>
    <Stroke d="M50 54V47" c={C.plum} width={3} />
    <Dot x={50} y={44.5} r={3.6} c={C.verm} />
    <path d="M21 64H79V79H21Z" fill={C.verm} />
    <rect x="26" y="53" width="48" height="41" rx="8" fill={C.plum} />
    <rect x="31" y="58" width="38" height="31" rx="4" fill={C.shell} />
    <rect x="37" y="63" width="8" height="9" rx="1.5" fill={C.plum} />
    <rect x="55" y="63" width="8" height="9" rx="1.5" fill={C.plum} />
    <path d="M38 77H62V84H38Z" fill={C.verm} />
    <path d="M44 77V84M50 77V84M56 77V84" stroke={C.shell} strokeWidth="1.6" />
  </>
);

/** A globe on its stand */
const Globe = () => (
  <>
    <Stroke d="M69 50A25 25 0 0 1 52 92" c={C.plum} width={3.4} />
    <path d="M37 96.500C40 90 60 90 63 96.500Z" fill={C.plum} />
    <Dot x={48} y={67} r={21} c={C.mint} />
    <path
      d="M34 52C40 47 48 45.6 53 48C54 53 48 54 47 58C46 62 38 62 36 67C35 71 30 72 27.3 69C26.5 62 29 56 34 52Z"
      fill={C.ink}
    />
    <path
      d="M56 60C62 57 67 60 68.9 67C69 73 66 79 61 83C56 82 57 76 54 73C51 69 52 62 56 60Z"
      fill={C.ink}
    />
    <path d="M36 78C40 76 45 79 46 83C45 87 41 86.5 38 85C35.5 83 34 80 36 78Z" fill={C.ink} />
  </>
);

type Paint = {
  base: string;
  a: string;
  b: string;
  Band: Row;
  Edge: Row;
  /** What it shows, in a word */ picture: string;
  Picture: () => ReactNode;
};

/** Each subject has a colour, a pattern and a picture of its own, so colour is never the only clue. */
export const SHELLS: Record<Subject, Paint> = {
  maths: {
    base: C.yolk,
    a: C.verm,
    b: C.ink,
    Band: Shapes,
    Edge: Peaks,
    picture: "sums",
    Picture: Sums,
  },
  english: {
    base: C.verm,
    a: C.shell,
    b: C.plum,
    Band: Loops,
    Edge: Scallops,
    picture: "letters",
    Picture: Letters,
  },
  science: {
    base: C.lagoon,
    a: C.ink,
    b: C.verm,
    Band: Buds,
    Edge: Beads,
    picture: "flask",
    Picture: Flask,
  },
  computing: {
    base: C.lilac,
    a: C.plum,
    b: C.verm,
    Band: Pixels,
    Edge: Pixels,
    picture: "robot",
    Picture: Robot,
  },
  humanities: {
    base: C.pink,
    a: C.plum,
    b: C.wine,
    Band: Waves,
    Edge: Scallops,
    picture: "globe",
    Picture: Globe,
  },
};

/** An egg that isn't a game of a subject: the one in the logo, on the sign-up page and at the PIN */
export const OUR_OWN: Paint = {
  base: C.yolk,
  a: C.verm,
  b: C.ink,
  Band: Beads,
  Edge: Peaks,
  picture: "flower",
  Picture: Flower,
};
