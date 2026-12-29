import type { Way } from "./usePages";

const POINTS = { newer: "M30 8L12 24L30 40M13 24H46", older: "M22 8L40 24L22 40M39 24H6" };
/** What the two arrows say */
export type Says = Record<Way, string>;

type ArrowProps = {
  way: Way;
  says: Says;
  /** There's nothing more that way. It stays in its place, and keeps the keyboard's. */
  isEnd: boolean;
  onTurn: (way: Way) => void;
  /** Beside the eggs it's a tall piece of paper, and below them it's a button like others. */
  isTall: boolean;
};

export const Arrow = ({ way, says, isEnd, onTurn, isTall }: ArrowProps) => (
  <button
    type="button"
    aria-disabled={isEnd}
    onClick={() => {
      onTurn(way);
    }}
    className={`group/arrow cut flex min-h-14 shrink-0 items-center justify-center gap-2 bg-shell font-bold text-ink transition-[background,scale,opacity] duration-150 not-aria-disabled:hover:bg-yolk not-aria-disabled:active:scale-97 aria-disabled:opacity-35 ${isTall ? "h-[calc(var(--egg)*1.24)] min-h-24 w-[6.5rem] flex-col self-start py-3.5" : `px-4 @max-[16rem]:flex-col @max-[16rem]:gap-0 @max-[16rem]:px-2 @max-[16rem]:py-2 ${way === "older" ? "flex-row-reverse" : ""}`}`}
  >
    <svg
      viewBox="0 0 52 48"
      aria-hidden="true"
      className={`transition-[translate] duration-200 ${isTall ? "w-11" : "w-7"} ${way === "older" ? "group-hover/arrow:translate-x-1" : "group-hover/arrow:-translate-x-1"} group-aria-disabled/arrow:translate-x-0`}
    >
      <path
        d={POINTS[way]}
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-verm"
      />
    </svg>
    {says[way]}
  </button>
);
