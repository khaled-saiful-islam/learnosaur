import { useLayoutEffect, useRef } from "react";
import { useGame } from "./GameContext";
import { Hear } from "./Hear";
import { NoVoice } from "./NoVoice";
import { Paper } from "./Paper";
import { PHRASES } from "./phrases";
import { Unseen } from "./Unseen";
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
  /** The big words of each item in this game, with its reason: the paper keeps room for them. */
  all: { text: string; why: string }[];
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
const ROWS = "grid content-center gap-2 low:gap-1";
const HINT = "mt-0.5 text-lg";
// A phone held sideways has room beside it, and none below.
const NOT_QUITE =
  "font-display text-[1.375rem] leading-tight text-balance low:text-[1.25rem] sideways:inline";
const WHY =
  "mt-0.5 text-lg leading-snug text-pretty low:text-[1.0625rem] low:leading-tight sideways:inline";

/** What the child has to do now, and why the last move was wrong. Put it first in the board. */
export function Question({ text, hint, say, help = [], again = [], all }: QuestionProps) {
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
  // On a low screen the reason takes the question's place, so that the board keeps its room. But
  // only where a child can do without: they can hear it again, or it's the same all the time.
  const swaps = listen || all.every((it) => it.text === text);
  return (
    <Paper>
      <div
        aria-live="polite"
        className={`@container grid items-center *:[grid-area:1/1] low:min-h-24 sideways:min-h-16! ${listen ? "min-h-[9.75rem]" : "min-h-[8.25rem]"}`}
      >
        <div className={ROWS}>
          <div className={`${ROW} ${why && swaps ? "low:hidden" : ""}`}>
            {listen && <Hear name="Hear the question" texts={[...say, ...help]} />}
            <div>
              <h2 ref={heading} tabIndex={-1} className={`outline-none ${sizeOf(text)}`}>
                {text}
              </h2>
              {!why && hint && <p className={HINT}>{hint}</p>}
            </div>
          </div>
          {why && (
            <div key={why} className={`animate-note ${ROW}`}>
              {listen && <Hear name="Hear why" texts={[PHRASES.notQuite, why, ...again]} />}
              <div className="text-pretty">
                <p className={NOT_QUITE}>{PHRASES.notQuite}</p> <p className={WHY}>{why}</p>
              </div>
            </div>
          )}
          <NoVoice />
        </div>
        {all.map((it, i) => (
          <RoomFor key={i} {...it} hint={hint} listen={listen} swaps={swaps} />
        ))}
      </div>
    </Paper>
  );
}

type RoomForProps = {
  text: string;
  why: string;
  hint: string | undefined;
  listen: boolean;
  swaps: boolean;
};

/**
 * The same words in the same place, but nobody sees or hears them. So the paper is as tall as its
 * tallest question with its reason from the start, and nothing below it moves when a reason comes,
 * just when a finger is there. If that would be more than half the screen, the text is so large
 * that the page is scrolled anyway.
 */
function RoomFor({ text, why, hint = "", listen, swaps }: RoomForProps) {
  const speaker = listen && <span className="size-[64px] shrink-0" />;
  const question = (
    <Unseen words={text} className={`font-display leading-[1.08] ${sizeOf(text)}`} />
  );
  return (
    <div
      aria-hidden="true"
      className="invisible grid max-h-[50svh] overflow-hidden *:[grid-area:1/1]"
    >
      <div className={ROWS}>
        <div className={`${ROW} ${swaps ? "low:hidden" : ""}`}>
          {speaker}
          {question}
        </div>
        <div className={ROW}>
          {speaker}
          <div className="text-pretty">
            <Unseen words={PHRASES.notQuite} className={NOT_QUITE} />{" "}
            <Unseen words={why} className={WHY} />
          </div>
        </div>
      </div>
      {swaps && (
        <div className={`${ROW} not-low:hidden`}>
          {speaker}
          <div>
            {question}
            <Unseen words={hint} className={HINT} />
          </div>
        </div>
      )}
    </div>
  );
}
