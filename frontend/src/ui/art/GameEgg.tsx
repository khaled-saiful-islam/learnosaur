import { useId } from "react";
import type { Level, Subject } from "../../features/games/content";
import { CRACK, EGG_SHAPE, Hatchling } from "./Egg";
import { across, C, Dot } from "./paint";
import { SHELLS } from "./shells";

const Line = ({ y, c }: { y: number; c: string }) => (
  <path d={`M0 ${String(y)}H100`} stroke={c} strokeWidth="1.6" />
);

/** From one side of the shell to the other. A crack that stops halfway looks unfinished. */
const ALL_ROUND = "M-6 45L8 39L20 48L33 39L46 49L59 40L72 49L85 40L106 47";

const Label = ({ children }: { children: string }) => (
  <>
    <rect x="4" y="46" width="92" height="46" fill={C.shell} />
    <path d="M4 51H96M4 87H96" stroke={C.verm} strokeWidth="1.6" />
    <text x="50" y="80.5" textAnchor="middle" fontSize="33" fill={C.ink} className="font-display">
      {children}
    </text>
  </>
);

/** What makes a game's egg look the way it does, on every screen */
export type EggLook = { subject: Subject; level?: Level };

type GameEggProps = EggLook & {
  /** New is whole, played is cracked, and three stars means it has hatched. */
  state?: "whole" | "cracked" | "hatched";
  /** A few letters or a number, painted on the shell. Four at most, or they don't fit. */
  label?: string;
};

/** A game's own egg. One painted band is easy, two is medium, and dark ends are advanced. */
export function GameEgg({ subject, level = "medium", state = "whole", label }: GameEggProps) {
  const id = useId();
  const { base, a, b, Band, Edge, picture, Picture } = SHELLS[subject];
  const shell = (
    <g clipPath={`url(#${id}egg)`}>
      <rect width="100" height="122" fill={base} />
      {level === "advanced" && (
        <>
          <path d="M0 0H100V22H0ZM0 110H100V122H0Z" fill={b} />
          {across(9).map((x) => (
            <Dot key={x} x={x} y={15} r={2.2} c={base} />
          ))}
        </>
      )}
      <Band y={30} c={a} />
      <Line y={23} c={b} />
      {level !== "easy" && (
        <>
          <Line y={36.5} c={b} />
          <Edge y={108} c={b} />
          <Line y={98} c={b} />
        </>
      )}
      {label === undefined ? (
        <g data-picture={picture}>
          <Picture />
        </g>
      ) : (
        <Label>{label}</Label>
      )}
      <path d="M72 -4C104 44 96 104 40 126L112 126V-4Z" fill={C.plum} opacity=".13" />
      {state === "cracked" && (
        <path
          d={ALL_ROUND}
          fill="none"
          stroke={C.plum}
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </g>
  );
  return (
    <svg
      viewBox="0 -8 100 130"
      aria-hidden="true"
      data-testid="game-egg"
      data-state={state}
      className="block w-full overflow-visible"
    >
      <defs>
        <clipPath id={`${id}egg`}>
          <path d={EGG_SHAPE} />
        </clipPath>
        <clipPath id={`${id}low`}>
          <path d={CRACK} />
        </clipPath>
      </defs>
      {state === "hatched" ? (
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
