import type { ReactNode } from "react";
import type { Subject } from "../../features/games/content";
import { SHELLS } from "./GameEgg";
import { C } from "./paint";

/** The crack is the same on every half, so it never shows what belongs together. */
const CRACK = "V3L88 9L75 2L62 9.5L50 3L38 9L25 2L13 8L0 3";

export type HalfShape = { crown: number; teeth: number; dome: number };
export type Side = "top" | "bottom";

type EggHalfProps = { subject: Subject; side: Side; shape: HalfShape; children: ReactNode };

/**
 * One half of a cracked egg, with words on it. It's as wide and high as the words need: only its
 * round end, its painted band and the teeth of the crack keep their shape.
 */
export function EggHalf({ subject, side, shape, children }: EggHalfProps) {
  const { base, a, b, Band } = SHELLS[subject];
  const { crown, teeth, dome } = shape;
  const isTop = side === "top";
  const round = `${String(dome)}px`;
  const crack = (
    <svg
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`block w-full shrink-0 ${isTop ? "-mt-px" : "-mb-px"}`}
      style={{ height: teeth }}
    >
      <path d={`M0 ${isTop ? "0" : "10"}H100${CRACK}Z`} fill={C.shell} />
      <path
        d={isTop ? "M95 0H100V3L95 5.5Z" : "M95 10H100V3L95 5.5Z"}
        fill={C.plum}
        opacity=".13"
      />
    </svg>
  );
  return (
    <span className="flex size-full flex-col">
      {!isTop && crack}
      <span
        className="relative flex grow items-center justify-center overflow-hidden bg-shell text-ink"
        style={{
          borderRadius: isTop
            ? `50% 50% 0 0 / ${round} ${round} 0 0`
            : `0 0 50% 50% / 0 0 ${round} ${round}`,
          paddingTop: isTop ? crown : 0,
          paddingBottom: isTop ? 0 : crown,
        }}
      >
        <svg
          viewBox="0 0 100 15"
          preserveAspectRatio="none"
          aria-hidden="true"
          className={`absolute inset-x-0 w-full ${isTop ? "top-0" : "bottom-0 -scale-y-100"}`}
          style={{ height: crown }}
        >
          <rect width="100" height="13" fill={base} />
          <path d="M0 13.2H100" stroke={b} strokeWidth="1.3" />
          <Band y={8.5} c={a} />
        </svg>
        <span className="relative px-[10px]">{children}</span>
        <span className="absolute inset-y-0 right-0 w-[5%] bg-plum/13" />
      </span>
      {isTop && crack}
    </span>
  );
}
