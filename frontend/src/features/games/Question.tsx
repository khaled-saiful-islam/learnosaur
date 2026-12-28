import { useLayoutEffect, useRef } from "react";
import { useGame } from "./GameContext";
import { Hear } from "./Hear";
import { NoVoice } from "./NoVoice";
import { Paper } from "./Paper";
import { PHRASES } from "./phrases";
import { useReadAloud } from "./useReadAloud";

type QuestionProps = {
  /** The big words: the item itself, or what to do when several are shown at once */
  text: string;
  /** What to do, in smaller words. After a wrong move the reason takes its place. */
  hint?: string;
  /** Read by itself whenever it changes: the item, and any words that change with it */
  say: string[];
  /** Read after it at the start of a round, and each time the child asks to hear the question */
  help?: string[];
  /** Read after the reason, if the child asks to hear that again: what they still have to do */
  again?: string[];
  /**
   * On a low screen a reason would push everything below it down, just when a finger is there.
   * `keeps room`: there's always room for one. `makes room`: it takes the question's place.
   */
  onLowScreen?: "grows" | "keeps room" | "makes room";
};

/**
 * Up to ten letters stay on one line, on any phone and with any size of text. A longer word gets
 * smaller letters.
 */
const sizeOf = (text: string) => {
  const word = Math.max(...text.split(/\s+/).map(({ length }) => length));
  if (text.length <= 24 && word <= 10) return "text-[min(clamp(1.625rem,4vw,2.125rem),11.5vw)]";
  return text.length <= 48 && word <= 10
    ? "text-[min(clamp(1.375rem,3vw,1.75rem),11.5vw)]"
    : "text-[min(1.25rem,11.5vw)]";
};

/** A speaker, and its words. With large text on a phone they lie below each other. */
const ROW = "flex items-center justify-center gap-[16px] @max-[15rem]:flex-col @max-[15rem]:gap-1";

const ROOM = {
  grows: "low:min-h-24 sideways:min-h-16!",
  "keeps room": "low:min-h-31 sideways:min-h-25!",
  "makes room": "low:min-h-25 sideways:min-h-18!",
};

/** What the child has to do now, and why the last move was wrong. Put it first in the board. */
export function Question({
  text,
  hint,
  say,
  help = [],
  again = [],
  onLowScreen = "grows",
}: QuestionProps) {
  const { phase, listen, why, done, onAsked } = useGame();
  const heading = useRef<HTMLHeadingElement>(null);
  const playing = phase === "playing";

  // The Play button has just gone. A screen reader goes on here, and Tab leads to the board.
  useLayoutEffect(() => {
    if (playing) heading.current?.focus({ preventScroll: true });
  }, [playing]);
  const asked = playing ? say.join("|") : "";
  useLayoutEffect(onAsked, [onAsked, asked]);
  useReadAloud(asked, () => {
    if (!playing) return [];
    return done === 0 ? [...say, ...help] : say;
  });

  if (!playing) return null;
  return (
    <Paper>
      <div
        aria-live="polite"
        className={`@container grid content-center gap-2 low:gap-1 ${ROOM[onLowScreen]} ${listen ? "min-h-[9.75rem]" : "min-h-[8.25rem]"}`}
      >
        <div className={`${ROW} ${why && onLowScreen === "makes room" ? "low:hidden" : ""}`}>
          {listen && <Hear name="Hear the question" texts={[...say, ...help]} />}
          <div>
            <h2 ref={heading} tabIndex={-1} className={`outline-none ${sizeOf(text)}`}>
              {text}
            </h2>
            {!why && hint && <p className="mt-0.5 text-lg">{hint}</p>}
          </div>
        </div>
        {why && (
          <div key={why} className={`animate-note ${ROW}`}>
            {listen && <Hear name="Hear why" texts={[PHRASES.notQuite, why, ...again]} />}
            <div>
              <p className="font-display text-[1.375rem] leading-tight low:text-[1.25rem]">
                {PHRASES.notQuite}
              </p>
              <p className="mt-0.5 text-lg leading-snug text-pretty low:text-[1.0625rem] low:leading-tight">
                {why}
              </p>
            </div>
          </div>
        )}
        <NoVoice />
      </div>
    </Paper>
  );
}
