import { useId } from "react";
import { C, Dot, Leaf, range } from "./paint";

const FAR =
  "M0 470C180 380 330 420 520 500C700 560 800 530 930 480C1110 400 1290 410 1440 460V700H0Z";
const NEAR = "M0 580C200 500 420 520 640 560C860 600 1120 510 1440 556V700H0Z";

const SUN_Y = 390;

const Sun = ({ x }: { x: number }) => (
  <>
    {range(28).map((i) => (
      <Leaf key={i} x={x} y={SUN_Y} turn={i * 12.857} size={7.8} c={i % 2 ? C.ray : C.shell} />
    ))}
    <Dot x={x} y={SUN_Y} r={165} c={C.sun} />
    <circle
      cx={x}
      cy={SUN_Y}
      r="141"
      fill="none"
      stroke={C.shell}
      strokeWidth="3"
      strokeDasharray="1 12"
      strokeLinecap="round"
    />
  </>
);

/**
 * Hills under a big sun. The sun stands behind whatever is drawn in front of it: in the middle, or
 * to one side on wide screens.
 * On wide screens the hills grow only with the width: the dark one is at most 12.5% of it.
 */
export function Scenery({ sun = "side" }: { sun?: "side" | "middle" }) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 1440 700"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className="absolute inset-x-0 bottom-0 -z-10 h-full w-full lg:h-auto"
    >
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
      <g className={sun === "side" ? "lg:hidden" : ""}>
        <Sun x={720} />
      </g>
      {sun === "side" && (
        <g className="max-lg:hidden">
          <Sun x={1110} />
        </g>
      )}
      <path d={FAR} fill={C.far} />
      <path d={FAR} fill={`url(#${id}mark)`} />
      <path d={NEAR} fill={C.plum} opacity=".18" transform="translate(0 -9)" />
      <path d={NEAR} fill={C.hill} />
      <path d={NEAR} fill={`url(#${id}grass)`} />
    </svg>
  );
}
