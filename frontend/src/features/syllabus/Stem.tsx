import type { ReactNode } from "react";
import { C, Leaf, Stroke } from "../../ui/art/paint";

/** It bends a little, this way and that. It's stretched to be as long as the words beside it. */
export const StemLine = ({ bend = 0 }: { bend?: number }) => (
  <svg
    viewBox="0 0 60 100"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="absolute size-full"
  >
    <path
      d={`M30 -1Q${String(30 + bend)} 50 30 101`}
      fill="none"
      stroke={C.mark}
      strokeWidth="3"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

type StemProps = {
  together: boolean;
  bend: number;
  last: boolean;
  /** Without a leaf, because something else grows there */ isBare?: boolean;
  /** A flower that has opened on it */ children: ReactNode;
};

/** One leaf for the child. Two yellow leaves for something to do together. */
export const Stem = ({ together, bend, last, isBare = false, children }: StemProps) => (
  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[60px]">
    <StemLine bend={bend} />
    {/* Beside the first line of words, whatever their size */}
    <svg
      viewBox="0 0 60 40"
      className="absolute top-[calc(0.625rem+0.75em-19px)] left-0 w-[60px] overflow-visible"
    >
      {!isBare && <Leaf x={30} y={28} turn={58} size={0.84} c={together ? C.yolk : C.mark} />}
      {together && <Leaf x={30} y={28} turn={-58} size={0.84} c={C.yolk} />}
    </svg>
    {children && (
      <span className="absolute top-[calc(0.625rem+0.75em-22px)] left-[8px] w-[44px]">
        <span className="block animate-pop">{children}</span>
      </span>
    )}
    {last && (
      <svg viewBox="0 0 60 16" className="absolute top-full left-0 w-[60px] overflow-visible">
        <Stroke d="M30 -1Q28 8 17 11M30 -1Q31 8 29 15M30 -1Q33 7 43 9" c={C.mark} />
      </svg>
    )}
  </span>
);
