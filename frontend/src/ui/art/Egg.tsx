import { useId } from "react";
import type { Subject } from "../../features/games/content";
import { across, C, Dot, Eye, Leaf } from "./paint";
import { OUR_OWN, SHELLS } from "./shells";

export const EGG_SHAPE =
  "M50 4C74 4 94 40 94 72C94 100 75 118 50 118C25 118 6 100 6 72C6 40 26 4 50 4Z";
export const CRACK = "M0 66L14 58L25 70L38 57L50 71L62 58L75 70L87 57L100 66V130H0Z";

/** A cream shell with thin outlines: not painted yet. */
const Unpainted = () => (
  <>
    <rect width="100" height="122" fill={C.shell} />
    <g fill="none" stroke={C.rose} strokeWidth="1.1">
      <path d="M0 28H100M0 32H100M0 92H100M0 96H100" />
      {across(11).map((x) => (
        <g key={x} transform={`translate(${String(x)} 0)`}>
          <path d="M0 27C3 22 3 17 0 12C-3 17 -3 22 0 27Z" />
          <circle cy="104" r="3.4" />
        </g>
      ))}
    </g>
  </>
);

export const Hatchling = () => (
  <g transform="translate(2 4)">
    <path
      d="M34 90C30 66 32 50 40 42C36 22 52 12 66 18C84 20 92 32 88 42C84 50 72 52 66 52C66 66 68 78 66 90Z"
      fill={C.pink}
    />
    <Leaf x={42} y={30} turn={-62} size={0.5} c={C.verm} />
    <Leaf x={38} y={40} turn={-78} size={0.5} c={C.verm} />
    <Leaf x={52} y={20} turn={-28} size={0.45} c={C.verm} />
    <Dot x={48} y={60} r={2.6} c={C.wine} />
    <Dot x={56} y={66} r={2.6} c={C.wine} />
    <Dot x={46} y={70} r={2.6} c={C.wine} />
    <Eye x={63} y={31} r={6.4} />
    <Dot x={82} y={31} r={1.8} c={C.plum} />
    <path
      d="M68 43C75 44 81 42 85 39"
      stroke={C.plum}
      strokeWidth="2.2"
      fill="none"
      strokeLinecap="round"
    />
  </g>
);

type PaintedEggProps = {
  /** From 0 (plain) to 3 (finished) */ painted: number;
  hatched: boolean;
  /** Whose colours and picture it gets. Without one, it's the app's own egg. */ subject?: Subject;
};

/**
 * An egg that's painted step by step: by each answer on the sign-up page, and while a game is made.
 * On the sign-up page it hatches at the end.
 */
export function PaintedEgg({ painted, hatched, subject }: PaintedEggProps) {
  const id = useId();
  const { base, a, b, Band, Edge, picture, Picture } = subject ? SHELLS[subject] : OUR_OWN;
  const shell = (
    <g clipPath={`url(#${id}egg)`}>
      <Unpainted />
      {painted > 0 && (
        <g className="animate-paint">
          <rect width="100" height="122" fill={base} />
          <path d="M0 23H100" stroke={b} strokeWidth="1.6" />
          <Band y={30} c={a} />
        </g>
      )}
      {painted > 1 && (
        <g className="animate-paint">
          <path d="M0 36.5H100M0 98H100" stroke={b} strokeWidth="1.6" />
          <Edge y={108} c={b} />
        </g>
      )}
      {painted > 2 && (
        <g className="animate-paint">
          <g data-picture={picture}>
            <Picture />
          </g>
        </g>
      )}
      <path d="M72 -4C104 44 96 104 40 126L112 126V-4Z" fill={C.plum} opacity=".13" />
    </g>
  );
  return (
    <svg
      viewBox="0 -8 100 130"
      aria-hidden="true"
      data-testid="egg"
      data-painted={painted}
      data-hatched={hatched}
      className={`block w-full overflow-visible ${hatched ? "animate-bump" : ""}`}
    >
      <defs>
        <clipPath id={`${id}egg`}>
          <path d={EGG_SHAPE} />
        </clipPath>
        <clipPath id={`${id}low`}>
          <path d={CRACK} />
        </clipPath>
      </defs>
      {hatched ? (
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
