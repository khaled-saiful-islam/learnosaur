import { motion } from "motion/react";
import { Fossil } from "../../../../ui/art/Fossils";
import { C, Dot, Leaf, range, Rosette } from "../../../../ui/art/paint";
import { Hear } from "../../Hear";
import { PHRASES } from "../../phrases";
import { Unseen } from "../../Unseen";
import { CRACKS, edgeOf, PIECES } from "./shapes";

export const SANDS = [C.sun, C.pink, C.ray, C.pink];

type RockProps = { stone: number; fill: string; edge: string };
/** A flat stone of any size, with its thickness under it. The page Change a question has them too. */
export const Rock = ({ stone, fill, edge }: RockProps) => (
  <svg
    viewBox="0 0 100 100"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="absolute inset-0 size-full overflow-visible"
  >
    <path d={edgeOf(stone)} fill={edge} className="translate-y-[5px] [transform-box:view-box]" />
    <path d={edgeOf(stone)} fill={fill} />
  </svg>
);

/** A flower or a leaf that was pressed in the rock */
const Print = ({ stone }: { stone: number }) => (
  <svg
    viewBox="0 0 40 40"
    aria-hidden="true"
    className="absolute top-1/2 left-3 w-7 -translate-y-1/2 max-sm:hidden"
  >
    {stone % 2 ? (
      <Rosette x={20} y={20} r={18} count={8} petal={C.rose} heart={C.verm} seed={C.shell} />
    ) : (
      <g transform="rotate(24 20 20)">
        {[-58, 0, 58].map((turn) => (
          <Leaf key={turn} x={20} y={34} turn={turn} size={0.9} c={C.rose} />
        ))}
        {range(3).map((i) => (
          <Dot key={i} x={12 + i * 8} y={39} r={1.8} c={C.verm} />
        ))}
      </g>
    )}
  </svg>
);

/**
 * Few letters are big, and a sentence is still easy to read. It's by the longest line of the
 * question, because a short one in bigger letters would look like the answer.
 */
const sizeOf = (longest: number) => {
  if (longest <= 16) return "font-display text-[clamp(1.5rem,3.4vw,2rem)] leading-tight";
  return longest <= 34 ? "text-xl leading-tight font-bold" : "text-lg leading-snug font-bold";
};
export const longestOf = (lines: string[]) => Math.max(...lines.map(({ length }) => length));
type WordsProps = { longest: number; children: string };
const Words = ({ longest, children }: WordsProps) => (
  <span className={`relative block text-balance ${sizeOf(longest)}`}>{children}</span>
);

type FaceProps = { stone: number; line: string; longest: number; isFine?: boolean };
// Below the line. A phone held sideways has room beside it, and none below.
const LINE_AND_MARK =
  "sideways:flex sideways:flex-wrap sideways:items-center sideways:justify-center sideways:gap-x-4";
const Face = ({ stone, line, longest, isFine = false }: FaceProps) => (
  <>
    <Rock
      stone={stone}
      fill={isFine ? C.mint : (SANDS[stone % SANDS.length] ?? C.sun)}
      edge={isFine ? C.grass : C.rose}
    />
    <Print stone={stone} />
    <span className="relative grid min-h-full place-content-center items-center px-[20px] py-1 *:[grid-area:1/1] sm:px-[48px]">
      <span className={isFine ? LINE_AND_MARK : "py-2 sideways:py-0"}>
        <Words longest={longest}>{line}</Words>
        {isFine && (
          <span className="animate-note mt-0.5 flex items-center justify-center gap-[6px] text-base leading-tight">
            <svg viewBox="0 0 40 40" className="w-[20px] shrink-0 overflow-visible">
              <Rosette x={20} y={20} r={20} count={8} petal={C.verm} heart={C.ink} seed={C.yolk} />
            </svg>
            {PHRASES.noMistakeHere}
          </span>
        )}
      </span>
      {/* Its room is there from the start, or the stones below would move when it comes. */}
      <span className={`invisible ${LINE_AND_MARK}`}>
        <Unseen words={line} className={`text-balance ${sizeOf(longest)}`} />
        <Unseen
          words={PHRASES.noMistakeHere}
          className="mt-0.5 pl-[26px] text-base leading-tight"
        />
      </span>
    </span>
  </>
);

/** The stone breaks into three, and they fall out of the wall. */
const Falling = (face: FaceProps) => (
  <span aria-hidden="true" className="absolute inset-0 z-20 motion-reduce:hidden">
    {PIECES.map((piece, i) => (
      <span
        key={piece}
        className="animate-fall absolute inset-0 grid"
        style={{
          clipPath: piece,
          ["--x" as string]: `${String([-34, -10, 46][i] ?? 0)}px`,
          ["--turn" as string]: `${String([-16, -7, 21][i] ?? 0)}deg`,
          animationDelay: `${String(0.16 + i * 0.05)}s`,
        }}
      >
        <Face {...face} />
      </span>
    ))}
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="animate-gone absolute inset-0 size-full [animation-delay:0.18s]"
    >
      <path
        d={CRACKS}
        fill="none"
        stroke={C.plum}
        strokeWidth="4"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

type HoleProps = {
  stone: number;
  fix: string;
  longest: number;
  fossil: { id: string; kind: number };
  calm: boolean;
};
/** What was behind it: the right line, and someone who wakes up. */
const Hole = ({ stone, fix, longest, fossil, calm }: HoleProps) => (
  <>
    <Rock stone={stone} fill={C.plum} edge={C.plumDeep} />
    <span className="relative grid min-h-full grid-cols-[minmax(0,1fr)_auto_minmax(62px,1fr)] items-center gap-[8px] px-[14px] py-2.5 text-shell sm:px-[24px]">
      <span />
      <Words longest={longest}>{fix}</Words>
      <motion.span
        layoutId={fossil.id}
        transition={calm ? { duration: 0 } : undefined}
        className="relative z-30 -my-3 block w-[clamp(62px,8vw,92px)] justify-self-end"
      >
        <span className="animate-wake block">
          <Fossil kind={fossil.kind} state="waking" />
        </span>
      </motion.span>
    </span>
  </>
);

type StoneProps = {
  stone: number;
  line: string;
  /** The right line, once the mistake is found here */
  fix: string | null;
  /** How many letters the question's longest line has */
  longest: number;
  fossil: { id: string; kind: number };
  /** It was tapped, and there's no mistake here. `shaken` is new each time. */
  shaken: number;
  listen: boolean;
  /** It's being said. */
  lit: boolean;
  asleep: boolean;
  calm: boolean;
  onChoose: () => void;
};

/** A line of words cut in a stone. If it's the mistake, the right line is behind it. */
export function Stone(props: StoneProps) {
  const { stone, line, fix, longest, fossil, shaken, listen, lit, asleep, calm, onChoose } = props;
  const isFine = shaken > 0;
  const words = fix ?? line;
  return (
    <li
      className={`grid items-center gap-[10px] ${listen ? "grid-cols-[1fr_auto] @max-[13rem]:grid-cols-1 @max-[13rem]:justify-items-center @max-[13rem]:*:first:w-full" : ""} ${fix === null ? "" : "relative z-10"}`}
    >
      <button
        type="button"
        data-stone={stone}
        aria-label={words}
        aria-description={isFine ? PHRASES.noMistakeHere : undefined}
        aria-disabled={asleep || isFine}
        onClick={onChoose}
        className={`relative grid h-full min-h-16 text-center sideways:min-h-14 transition-[scale] duration-150 focus-visible:outline-yolk active:scale-98 ${lit ? "scale-103" : ""}`}
      >
        {fix === null ? (
          <span
            key={`${line} ${String(shaken)}`}
            className={`relative grid ${isFine ? "animate-no" : "animate-set"}`}
            style={isFine ? undefined : { animationDelay: `${String(stone * 0.07)}s` }}
          >
            <Face stone={stone} line={line} longest={longest} isFine={isFine} />
          </span>
        ) : (
          <>
            <Hole stone={stone} fix={fix} longest={longest} fossil={fossil} calm={calm} />
            <Falling stone={stone} line={line} longest={longest} />
          </>
        )}
      </button>
      {listen && (
        <Hear
          name={`Hear "${words}"`}
          texts={isFine ? [words, PHRASES.noMistakeHere] : [words]}
          className="bg-shell!"
        />
      )}
    </li>
  );
}
