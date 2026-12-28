import { useId } from "react";
import { C, Dot, range } from "./paint";

const X = 905;
const TOP = 300;
const CONE = "M694 640L859 300C885 290 925 290 951 300L1116 640Z";
/** The middle of its mouth, on the same paper */
export const CRATER = { x: X, y: TOP };
const LAVA = [2, 2.9, 2.2, 3.2, 2];

const Zigzag = ({ y, c }: { y: number; c: string }) => (
  <path
    d={`M${String(X - 260)} ${String(y)}${"l20 -20l20 20".repeat(13)}`}
    fill="none"
    stroke={c}
    strokeWidth="5"
  />
);

/** Stands behind the hills of the children's valley. Drawn on the scenery's 1440 by 700 paper. */
export function Volcano() {
  const id = useId();
  return (
    <>
      <clipPath id={id}>
        <path d={CONE} />
      </clipPath>
      <path d={CONE} fill={C.wine} />
      <g clipPath={`url(#${id})`}>
        <Zigzag y={TOP + 120} c={C.pink} />
        {range(27).map((i) => (
          <Dot key={i} x={X - 260 + i * 20} y={TOP + 152} r={4} c={C.yolk} />
        ))}
        <Zigzag y={TOP + 196} c={C.rose} />
        {LAVA.map((long, i) => (
          <path
            key={i}
            transform={`translate(${String(X - 52 + i * 26)} ${String(TOP - 14)}) scale(1.5 ${String(long)})`}
            d="M-10 0H10V18C10 32 -10 32 -10 18Z"
            fill={i % 2 ? C.yolk : C.verm}
          />
        ))}
        <path d="M925 280L975 660H1365V280Z" fill={C.plum} opacity=".3" />
      </g>
    </>
  );
}
