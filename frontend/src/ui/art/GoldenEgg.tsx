import { useId } from "react";
import { EGG_SHAPE } from "./Egg";
import { across, C, Dot, Leaf, range, Stroke } from "./paint";

const RAYS = 12;

/** Paper rays around the egg, long and short by turns. They turn slowly. */
const Rays = () => (
  <svg
    viewBox="-100 -100 200 200"
    className="absolute inset-0 size-full animate-turn overflow-visible"
  >
    {range(RAYS * 2).map((i) => (
      <path
        key={i}
        transform={`rotate(${String((i * 180) / RAYS)})`}
        d={i % 2 === 0 ? "M-3 -58L0 -99L3 -58Z" : "M-2.2 -56L0 -80L2.2 -56Z"}
        fill={i % 2 === 0 ? C.yolk : C.verm}
      />
    ))}
  </svg>
);

/**
 * The light behind an egg on the parent's home, as wide as `--egg`. It comes on while someone points
 * at the egg, reaches it with the keyboard or presses it. The egg is the `peer` before it.
 */
export const Light = () => (
  <span
    aria-hidden="true"
    data-testid="light"
    className="pointer-events-none absolute top-[calc(var(--egg)*0.65)] left-1/2 -z-10 aspect-square w-[calc(var(--egg)*2.08)] -translate-1/2 scale-60 opacity-0 transition-[opacity,scale] duration-400 ease-out peer-hover:scale-100 peer-hover:opacity-100 peer-focus-visible:scale-100 peer-focus-visible:opacity-100 peer-active:scale-100 peer-active:opacity-100"
  >
    <span className="absolute inset-0 animate-glow rounded-full bg-[radial-gradient(closest-side,var(--color-shell)_34%,var(--color-sun)_50%,color-mix(in_srgb,var(--color-yolk)_55%,transparent)_66%,transparent)]" />
    <Rays />
  </span>
);

/** Where the sparks start around the egg, in percent, and when each one goes up */
const SPARKS = [
  { x: 12, y: 58, wait: 0, c: C.verm },
  { x: 86, y: 50, wait: 0.9, c: C.yolk },
  { x: 24, y: 24, wait: 1.7, c: C.yolk },
  { x: 76, y: 20, wait: 2.4, c: C.verm },
  { x: 50, y: 8, wait: 3.1, c: C.shell },
];

/** A star with four points, cut out of paper */
const STAR =
  "M0 -10C1.4 -3 3 -1.4 10 0C3 1.4 1.4 3 0 10C-1.4 3 -3 1.4 -10 0C-3 -1.4 -1.4 -3 0 -10Z";

/** The crack goes right around the shell, from one side to the other, in teeth of different sizes. */
const CRACK = "M-6 57L7 48L17 60L28 47L39 61L50 48L61 62L71 49L82 60L92 47L106 57";
/** Everything above the crack, and everything below it */
const LID = `${CRACK}V-30H-6Z`;
const CUP = `${CRACK}V140H-6Z`;

/** Only to be seen while someone points at the egg, reaches it with the keyboard or presses it */
const LIT =
  "opacity-0 transition-opacity duration-400 group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100";

/** The painted shell. It's drawn twice: once for the lid and once for the cup. */
const Shell = ({ gold, light }: { gold: string; light: string }) => (
  <>
    <rect y="-2" width="100" height="126" fill={gold} />
    <rect y="-2" width="100" height="126" fill={light} className={LIT} />
    <path d="M0 22H100" stroke={C.verm} strokeWidth="1.6" />
    {across(9).map((x) => (
      <Dot key={x} x={x} y={28} r={2.4} c={C.verm} />
    ))}
    <path d="M0 34.5H100" stroke={C.verm} strokeWidth="1.6" />
    {across(13).map((x) => (
      <Leaf key={x} x={x} y={16} size={0.36} c={C.verm} />
    ))}
    {across(12).map((x) => (
      <path key={x} d={`M${String(x - 6)} 122l6 -12l6 12Z`} fill={C.verm} />
    ))}
    <path d="M72 -4C104 44 96 104 40 126L112 126V-4Z" fill={C.verm} opacity=".14" />
    <g data-crack>
      <Stroke d={CRACK} c={C.vermDeep} width={2.4} />
    </g>
  </>
);

/**
 * The egg that's waiting to become a game: golden, and cracked all the way round. Point at it, and
 * its lid lifts and lets the light out. Someone who asked for less movement sees the same light,
 * standing still.
 */
export function GoldenEgg() {
  const id = useId();
  const paint = { gold: `url(#${id}gold)`, light: `url(#${id}light)` };
  const cut = (part: string) => `url(#${id}${part})`;
  return (
    <span aria-hidden="true" data-testid="golden-egg" className="relative block">
      <svg viewBox="0 -8 100 130" className="relative block w-full overflow-visible">
        <defs>
          <radialGradient id={`${id}gold`} gradientUnits="userSpaceOnUse" cx="38" cy="40" r="95">
            <stop offset="0" stopColor={C.sun} />
            <stop offset=".55" stopColor={C.yolk} />
            <stop offset="1" stopColor={C.verm} />
          </radialGradient>
          <radialGradient id={`${id}light`} gradientUnits="userSpaceOnUse" cx="47" cy="60" r="70">
            <stop offset="0" stopColor={C.shell} />
            <stop offset=".3" stopColor={C.sun} />
            <stop offset=".68" stopColor={C.yolk} />
            <stop offset="1" stopColor={C.verm} />
          </radialGradient>
          <clipPath id={`${id}egg`}>
            <path d={EGG_SHAPE} />
          </clipPath>
          <clipPath id={`${id}lid`} clipPath={cut("egg")}>
            <path d={LID} />
          </clipPath>
          <clipPath id={`${id}cup`} clipPath={cut("egg")}>
            <path d={CUP} />
          </clipPath>
        </defs>
        {/* What's inside is nothing but light. */}
        <path d={EGG_SHAPE} transform="translate(2 1) scale(.96)" fill={C.shell} />
        <g clipPath={cut("cup")}>
          <Shell {...paint} />
        </g>
        <g className="origin-[88px_50px] transition-[translate,rotate] duration-300 ease-out group-hover:-translate-y-[6.5px] group-hover:-rotate-[2.5deg] group-focus-visible:-translate-y-[6.5px] group-focus-visible:-rotate-[2.5deg] group-active:-translate-y-[6.5px] group-active:-rotate-[2.5deg]">
          <g
            clipPath={cut("lid")}
            className="group-hover:animate-lid group-focus-visible:animate-lid"
          >
            <Shell {...paint} />
          </g>
        </g>
        <g clipPath={cut("egg")}>
          <path
            d="M-40 -10L-14 -10L-34 130L-60 130Z"
            fill={C.shell}
            opacity=".75"
            className="group-hover:animate-glint group-focus-visible:animate-glint"
          />
        </g>
      </svg>
      <span className={`absolute inset-0 ${LIT}`}>
        {SPARKS.map(({ x, y, wait, c }) => (
          <svg
            key={wait}
            viewBox="-10 -10 20 20"
            className="pointer-events-none absolute w-[13%] animate-spark overflow-visible"
            style={{
              left: `${String(x - 6)}%`,
              top: `${String(y)}%`,
              animationDelay: `${String(wait)}s`,
            }}
          >
            <path d={STAR} fill={c} />
          </svg>
        ))}
      </span>
    </span>
  );
}
