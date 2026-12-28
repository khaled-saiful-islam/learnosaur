import { C, Dot, Dots, Drawing, Eye, Leaves, Rosette, Stroke } from "./paint";

/** Brothers and sisters: [body, leaves, flower] */
const COATS = [
  [C.pink, C.verm, C.yolk],
  [C.yolk, C.plum, C.pink],
  [C.mint, C.ink, C.verm],
  [C.lilac, C.wine, C.yolk],
] as const;

type BabyProps = {
  /** Which coat it has. Any number will do. */
  coat: number;
};

/** A small long-neck that has just hatched, with a bit of shell still on its head. */
export function Baby({ coat }: BabyProps) {
  const [body, leaves, flower] = COATS[coat % COATS.length] ?? COATS[0];
  return (
    <Drawing size="104 104">
      <path d="M34 80h12v18q0 4-6 4t-6-4ZM60 80h12v18q0 4-6 4t-6-4Z" fill={C.wine} />
      <Leaves
        c={leaves}
        at={[
          [60, 40, -84, 0.36],
          [58, 28, -66, 0.36],
          [64, 16, -40, 0.36],
          [54, 54, -44, 0.36],
          [40, 58, -22, 0.36],
          [28, 68, -40, 0.36],
        ]}
      />
      <path
        d="M4 70C12 84 24 84 31 75C35 61 46 54 59 55C63 46 59 36 58 27C57 13 69 6 81 9C93 11 99 20 96 29C93 36 83 36 78 37C75 45 79 57 79 70C79 80 75 86 72 88V97Q72 101 66 101T60 97V90H50V97Q50 101 44 101T38 97V88C20 90 6 82 4 70Z"
        fill={body}
      />
      <Rosette x={56} y={73} r={11} count={7} petal={flower} heart={C.verm} seed={C.shell} />
      <Dots
        c={C.wine}
        at={[
          [18, 80, 1.6],
          [26, 83, 1.9],
          [68, 48, 1.6],
          [67, 40, 1.4],
        ]}
      />
      <path
        d="M62 17C61 4 74 -3 86 2C91 4 94 8 94 13L88 10L83 16L77 9L71 16L66 11Z"
        fill={C.shell}
      />
      <Eye x={78} y={21} r={5.4} />
      <Dot x={92} y={24} r={1.4} c={C.wine} />
      <Stroke d="M80 31C86 32 91 31 94 28" c={C.wine} width={1.8} />
    </Drawing>
  );
}
