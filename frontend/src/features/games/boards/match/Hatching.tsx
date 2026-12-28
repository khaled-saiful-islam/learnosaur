import type { Subject } from "../../content";
import { HalfPicture } from "./HalfButton";
import type { Halves } from "./halves";

export type Hatched = {
  id: string;
  left: number;
  top: number;
  height: { top: number; bottom: number };
};

type HatchingProps = {
  egg: Hatched;
  subject: Subject;
  texts: { top: string; bottom: string };
  halves: Halves;
  plain: boolean;
  onGone: () => void;
};

/** The whole egg for a moment. Then its lid flies off, and the shell is gone. The baby comes later. */
export const Hatching = ({ egg, subject, texts, halves, plain, onGone }: HatchingProps) => (
  <div
    aria-hidden="true"
    className="half-lit pointer-events-none absolute z-20 animate-bump"
    style={{ left: egg.left, top: egg.top, width: halves.width, animationIterationCount: 1 }}
  >
    <div className="flex animate-lid *:grow" style={{ height: egg.height.top }}>
      <HalfPicture {...{ subject, halves, plain }} side="top" text={texts.top} />
    </div>
    <div
      className="flex animate-shell *:grow"
      style={{ height: egg.height.bottom, marginTop: -halves.teeth }}
      onAnimationEnd={onGone}
    >
      <HalfPicture {...{ subject, halves, plain }} side="bottom" text={texts.bottom} />
    </div>
  </div>
);
