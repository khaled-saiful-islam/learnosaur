import type { ReactNode } from "react";
import { C, Dot, Leaf } from "./paint";

const SHAPE = "M50 1C76 20 99 44 98 74C96 102 78 119 50 119C22 119 4 102 2 74C1 44 24 20 50 1Z";
/** The colours come from where a plate lies first, so they never show where it belongs. */
const COATS = [
  [C.yolk, C.verm],
  [C.pink, C.wine],
  [C.mint, C.ink],
  [C.lilac, C.plum],
  [C.rose, C.wine],
] as const;

/** One plate from a stegosaurus's back, with words or a number on it. It fills the space it gets. */
export function Plate({ coat, children }: { coat: number; children: ReactNode }) {
  const [base, edge] = COATS[coat % COATS.length] ?? COATS[0];
  return (
    <span className="relative flex size-full items-center justify-center">
      <svg
        viewBox="0 0 100 120"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-0 size-full overflow-visible"
      >
        <path d={SHAPE} fill={base} />
        <path
          d={SHAPE}
          transform="translate(50 63) scale(.84) translate(-50 -61)"
          fill="none"
          stroke={edge}
          strokeWidth="2.6"
          strokeDasharray="0.1 7"
          strokeLinecap="round"
        />
        <Leaf x={50} y={36} size={0.62} c={edge} />
        <Dot x={50} y={110} r={2.4} c={edge} />
        <path
          d="M86 32C102 56 102 96 70 116C88 108 98 92 98 74C99 58 94 44 86 32Z"
          fill={C.plum}
          opacity=".16"
        />
      </svg>
      <span className="relative mt-[15%] px-[6%] text-ink">{children}</span>
    </span>
  );
}

/** Where a plate is missing. The next one to fill is bright. */
export const NoPlate = ({ isNext }: { isNext: boolean }) => (
  <svg
    viewBox="0 0 100 120"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="block size-full overflow-visible"
  >
    {/* Whatever stands behind it, such as the volcano, would look like a plate. */}
    <path d={SHAPE} fill="var(--color-sky)" fillOpacity=".88" />
    <path
      d={SHAPE}
      fill={isNext ? C.yolk : C.shell}
      fillOpacity={isNext ? 0.5 : 0.3}
      stroke={isNext ? C.verm : C.plum}
      strokeOpacity={isNext ? 1 : 0.4}
      strokeWidth={isNext ? 3.5 : 2.4}
      strokeDasharray="7 6"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);
