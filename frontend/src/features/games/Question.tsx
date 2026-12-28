import { useLayoutEffect, useRef } from "react";
import { useGame } from "./GameContext";
import { Hear } from "./Hear";
import { Paper } from "./Paper";
import { PHRASES } from "./phrases";
import { useReadAloud } from "./useReadAloud";

export const NO_VOICE = "We can't read aloud just now. Ask a grown-up to read with you.";

type QuestionProps = {
  /** The big words: the item itself, or what to do when several are shown at once */
  text: string;
  /** What to do, in smaller words. After a wrong move the reason takes its place. */
  hint?: string;
  /** Read by itself whenever it changes: the item, and any words that change with it */
  say: string[];
  /** Read after it at the start of a round, and each time the child asks to hear the question */
  help?: string[];
};

const sizeOf = ({ length }: string) => {
  if (length <= 24) return "text-[clamp(1.625rem,4vw,2.125rem)]";
  return length <= 48 ? "text-[clamp(1.375rem,3vw,1.75rem)]" : "text-[1.25rem]";
};

/** What the child has to do now, and why the last move was wrong. Put it first in the board. */
export function Question({ text, hint, say, help = [] }: QuestionProps) {
  const { phase, listen, why, done, voice } = useGame();
  const heading = useRef<HTMLHeadingElement>(null);
  const playing = phase === "playing";

  // The Play button has just gone. A screen reader goes on here, and Tab leads to the board.
  useLayoutEffect(() => {
    if (playing) heading.current?.focus({ preventScroll: true });
  }, [playing]);
  useReadAloud(playing ? say.join("|") : "", () => {
    if (!playing) return [];
    return done === 0 ? [...say, ...help] : say;
  });

  if (!playing) return null;
  return (
    <Paper>
      <div
        aria-live="polite"
        className={`grid content-center gap-2 [@media(max-height:760px)]:min-h-24 sideways:min-h-16! ${listen ? "min-h-[9.75rem]" : "min-h-[8.25rem]"}`}
      >
        <div className="flex items-center justify-center gap-4">
          {listen && <Hear name="Hear the question" texts={[...say, ...help]} />}
          <div>
            <h2 ref={heading} tabIndex={-1} className={`outline-none ${sizeOf(text)}`}>
              {text}
            </h2>
            {!why && hint && <p className="mt-0.5 text-lg">{hint}</p>}
          </div>
        </div>
        {why && (
          <div key={why} className="animate-note flex items-center justify-center gap-4">
            {listen && <Hear name="Hear why" texts={[PHRASES.notQuite, why]} />}
            <div>
              <p className="font-display text-[1.375rem] leading-tight">{PHRASES.notQuite}</p>
              <p className="mt-0.5 text-lg leading-snug text-pretty">{why}</p>
            </div>
          </div>
        )}
        {listen && !voice.canSpeak && <p className="font-bold">{NO_VOICE}</p>}
      </div>
    </Paper>
  );
}
