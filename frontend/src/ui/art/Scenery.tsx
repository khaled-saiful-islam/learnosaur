import { useId } from "react";
import { C, Dot, Leaf, range } from "./paint";
import { Volcano } from "./Volcano";

const MEADOW = {
  far: "M0 470C180 380 330 420 520 500C700 560 800 530 930 480C1110 400 1290 410 1440 460V700H0Z",
  near: "M0 580C200 500 420 520 640 560C860 600 1120 510 1440 556V700H0Z",
};
const VALLEY = {
  far: "M0 520C180 430 330 480 520 540C700 590 800 570 930 540C1110 460 1290 470 1440 510V700H0Z",
  near: "M0 610C200 540 420 560 640 600C860 640 1120 540 1440 590V700H0Z",
};

export const Sun = ({ x, y = 390, r = 165 }: { x: number; y?: number; r?: number }) => (
  <>
    {range(28).map((i) => (
      <Leaf key={i} x={x} y={y} turn={i * 12.857} size={r * 0.0473} c={i % 2 ? C.ray : C.shell} />
    ))}
    <Dot x={x} y={y} r={r} c={C.sun} />
    <circle
      cx={x}
      cy={y}
      r={r * 0.86}
      fill="none"
      stroke={C.shell}
      strokeWidth="3"
      strokeDasharray="1 12"
      strokeLinecap="round"
    />
  </>
);

/** What the hills are printed with. Their ids start with `id`. */
export const Patterns = ({ id }: { id: string }) => (
  <defs>
    <pattern id={`${id}mark`} width="58" height="46" patternUnits="userSpaceOnUse">
      <Leaf x={14} y={24} size={0.5} c={C.mark} />
      <Leaf x={43} y={46} size={0.5} c={C.mark} />
    </pattern>
    <pattern id={`${id}grass`} width="44" height="34" patternUnits="userSpaceOnUse">
      <path
        d="M8 16q3 -8 0 -14M8 16q8 -4 10 -11M8 16q-7 -4 -9 -10M31 33q3 -8 0 -14M31 33q8 -4 10 -11M31 33q-7 -4 -9 -10"
        fill="none"
        stroke={C.grass}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </pattern>
  </defs>
);

type HillsProps = { id: string; far: string; near: string };
export const Hills = ({ id, far, near }: HillsProps) => (
  <>
    <path d={far} fill={C.far} />
    <path d={far} fill={`url(#${id}mark)`} />
    <path d={near} fill={C.plum} opacity=".18" transform="translate(0 -9)" />
    <path d={near} fill={C.hill} />
    <path d={near} fill={`url(#${id}grass)`} />
  </>
);

type SceneryProps = {
  /** Where the sun stands on wide screens. On phones it's in the middle. None if something else shines. */
  sun?: "side" | "middle" | "none";
  /** The valley has a volcano, on the right. */
  place?: "meadow" | "valley";
};

/**
 * Hills under a big sun, which stands behind whatever is drawn in front of it.
 * On wide screens the hills grow only with the width: the dark one is at most 12.5% of it.
 * The valley never grows with the text size, or its volcano would rise into the child's name.
 */
export function Scenery({ sun = "side", place = "meadow" }: SceneryProps) {
  const id = useId();
  const valley = place === "valley";
  const { far, near } = valley ? VALLEY : MEADOW;
  return (
    <svg
      viewBox="0 0 1440 700"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={`scenery absolute inset-x-0 bottom-0 -z-10 w-full lg:h-auto ${valley ? "h-[336px]" : "h-full"}`}
    >
      <Patterns id={id} />
      {valley ? (
        <>
          <Sun x={905} y={262} r={118} />
          <Volcano />
        </>
      ) : (
        <>
          <g className={sun === "side" ? "lg:hidden" : sun === "none" ? "hidden" : ""}>
            <Sun x={720} />
          </g>
          {sun === "side" && (
            <g className="max-lg:hidden">
              <Sun x={1110} />
            </g>
          )}
        </>
      )}
      <Hills id={id} far={far} near={near} />
    </svg>
  );
}
