import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Stars } from "../../ui/art/Stars";
import { Button } from "../../ui/Button";
import { useGame } from "./GameContext";
import { Hear } from "./Hear";
import { Paper } from "./Paper";
import { LIT, useLit } from "./lit";
import { isPhrase, PHRASES, type Phrase } from "./phrases";
import { countRight, type Tries } from "./stars";
import { useReadAloud } from "./useReadAloud";

/** When the last star has opened */
const AFTER_STARS_MS = 1_400;
const STARS_ALOUD = [PHRASES.oneStar, PHRASES.twoStars, PHRASES.threeStars];

type FinishProps = {
  heading: Phrase;
  tries: Tries;
  stars: number;
  /** Read aloud too, if it's one of our phrases. It may come later: saving takes a moment. */
  note?: string | null;
  after?: ReactNode;
  onAgain: () => void;
  /** They tapped it, and the questions aren't here yet. */ isWaiting: boolean;
  onLeave: () => void;
};

export function Finish({ heading, tries, stars, note, after, isWaiting, ...on }: FinishProps) {
  const { onAgain, onLeave } = on;
  const { listen } = useGame();
  const lit = useLit();
  const title = useRef<HTMLHeadingElement>(null);
  const hasBegun = useRef(false);
  const noteAloud = note && isPhrase(note) ? [note] : [];
  const rest = [...noteAloud, PHRASES.playAgain, PHRASES.done];
  const texts = [heading, STARS_ALOUD[stars - 1] ?? PHRASES.oneStar, ...rest];
  useLayoutEffect(() => {
    title.current?.focus();
  }, []);
  useReadAloud(
    [heading, ...noteAloud].join(" "),
    () => {
      const isLate = hasBegun.current;
      hasBegun.current = true;
      return isLate ? rest : texts;
    },
    AFTER_STARS_MS,
  );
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
          <Button
            look="main"
            onClick={onAgain}
            aria-disabled={isWaiting}
            className={`min-h-16 ${LIT}`}
            {...lit(PHRASES.playAgain)}
          >
            {PHRASES.playAgain}
          </Button>
          {after}
          <Button look="child" onClick={onLeave} className={LIT} {...lit(PHRASES.done)}>
            {PHRASES.done}
          </Button>
        </div>
      </div>
    </Paper>
  );
}
