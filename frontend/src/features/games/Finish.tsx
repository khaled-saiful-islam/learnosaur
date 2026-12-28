import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Stars } from "../../ui/art/Stars";
import { Button } from "../../ui/Button";
import { useGame } from "./GameContext";
import { Hear } from "./Hear";
import { Paper } from "./Paper";
import { PHRASES, type Phrase } from "./phrases";
import { countRight, type Tries } from "./stars";
import { useReadAloud } from "./useReadAloud";

/** When the last star has opened */
const AFTER_STARS_MS = 1_400;
const STARS_ALOUD = [PHRASES.oneStar, PHRASES.twoStars, PHRASES.threeStars];

type FinishProps = {
  heading: Phrase;
  tries: Tries;
  stars: number;
  note?: ReactNode;
  after?: ReactNode;
  onAgain: () => void;
  onLeave: () => void;
};

export function Finish({ heading, tries, stars, note, after, onAgain, onLeave }: FinishProps) {
  const { listen } = useGame();
  const title = useRef<HTMLHeadingElement>(null);
  const texts = [heading, STARS_ALOUD[stars - 1] ?? PHRASES.oneStar];
  useLayoutEffect(() => {
    title.current?.focus();
  }, []);
  useReadAloud(heading, () => texts, AFTER_STARS_MS);
  return (
    <Paper dark>
      <div className="animate-pop grid justify-items-center gap-2">
        {/* A new key, so the stars open again if the server gives another number. */}
        <Stars key={stars} count={stars} />
        <h2 ref={title} tabIndex={-1} className="text-[clamp(1.75rem,4.6vw,2.5rem)] outline-none">
          {heading}
        </h2>
        <p className="text-lg">
          {countRight(tries)} of {Object.keys(tries).length} right first time
        </p>
        {note && <div className="text-lg font-bold text-balance">{note}</div>}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          {listen && <Hear name="Hear it again" texts={texts} />}
          <Button look="main" onClick={onAgain} className="min-h-16">
            Play again
          </Button>
          {after}
          <Button look="child" onClick={onLeave}>
            Done
          </Button>
        </div>
      </div>
    </Paper>
  );
}
