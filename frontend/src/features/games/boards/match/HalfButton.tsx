import { motion, type MotionValue } from "motion/react";
import type { Subject } from "../../content";
import { EggHalf, type Side } from "../../../../ui/art/EggHalf";
import { Hear } from "../../Hear";
import { useDrag, type Point } from "../useDrag";
import { tapTime } from "../useSecondTap";
import type { Halves } from "./halves";

/** Longer words are easier to read in the plainer letters. */
const DISPLAY_LETTERS = 24;

type WordsProps = { text: string; halves: Halves; plain: boolean };
const Words = ({ text, halves, plain }: WordsProps) => (
  <span
    className={`block text-center text-balance ${plain ? "font-bold" : "font-display"}`}
    style={{ fontSize: `${String(halves.font)}rem`, lineHeight: 1.12 }}
  >
    {text}
  </span>
);

export const isPlain = (texts: readonly string[], { font }: Halves) =>
  font < 1.25 || texts.some(({ length }) => length > DISPLAY_LETTERS);

type HalfPictureProps = WordsProps & { subject: Subject; side: Side };
export const HalfPicture = ({ subject, side, ...words }: HalfPictureProps) => (
  <EggHalf subject={subject} side={side} shape={words.halves}>
    <Words {...words} />
  </EggHalf>
);

type HalfButtonProps = HalfPictureProps & {
  /** The ID of its pair */
  pair: string;
  /** Read aloud. Only in listening games. */
  say?: string;
  picked: boolean;
  /** The other half is being held over it, or its words are being said. */
  lit: boolean;
  /** It didn't fit. Another number each time, so it's shown each time. */
  no: number;
  /** It rocks now and then: this is what can be tapped next. */
  cue: boolean;
  late: number;
  asleep: boolean;
  carry: { x: MotionValue<number>; y: MotionValue<number> } | null;
  /** The page is too long for the screen, so a finger scrolls it, and halves are tapped. */
  scrolls: boolean;
  /** When: see `useSecondTap` */
  onTap: (at: number | null) => void;
  onLift: () => boolean;
  onDrag: (by: Point, isFar: boolean) => void;
  onLetGo: (letGo: boolean) => void;
};

/** One half of an egg. It can be tapped or dragged. Beside it there's a speaker in listening games. */
export function HalfButton(props: HalfButtonProps) {
  const { pair, say, picked, lit, no, cue, late, asleep, carry, scrolls, onTap, ...rest } = props;
  const { onLift, onDrag, onLetGo, ...picture } = rest;
  const { side, text, halves } = picture;
  const { handlers, wasDragged } = useDrag({
    onLift,
    onDrag: (_, by, isFar) => {
      onDrag(by, isFar);
    },
    onLetGo: (finger) => {
      onLetGo(finger !== null);
    },
  });
  const isUp = picked || carry !== null;
  const edge = isUp || lit ? "half-lit" : "";
  return (
    <li className="flex items-stretch justify-center gap-[4px]">
      {say !== undefined && (
        <Hear name={`Hear "${text}"`} texts={[say]} className="shrink-0 self-center bg-shell/90!" />
      )}
      <motion.button
        type="button"
        data-half={side}
        data-pair={pair}
        aria-pressed={picked}
        aria-disabled={asleep}
        {...handlers}
        onClick={(tap) => {
          if (!wasDragged(tap)) onTap(tapTime(tap));
        }}
        className={`relative block shrink select-none ${scrolls ? "" : "touch-none"} ${isUp ? "z-20" : ""}`}
        style={{ width: halves.width, minHeight: halves.height, ...(carry ?? {}) }}
      >
        <span key={no} className={`block size-full ${no > 0 ? "animate-no" : ""}`}>
          <span
            className={`block size-full transition-[scale,translate,filter] duration-200 ${edge} ${picked && !carry ? "-translate-y-1 scale-106" : ""}`}
          >
            <span
              className={`flex size-full animate-pop *:grow ${cue ? "is-cue" : ""}`}
              style={{ animationDelay: `${String(late)}s` }}
            >
              <HalfPicture {...picture} />
            </span>
          </span>
        </span>
      </motion.button>
    </li>
  );
}
