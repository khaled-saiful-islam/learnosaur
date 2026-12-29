import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { GameEgg } from "../../ui/art/GameEgg";
import type { Level, Subject } from "../games/content";
import { FIRST_SUBJECT, LEVELS, SUBJECTS } from "../games/games";
import { MOST_LETTERS } from "./address";

type OneOfProps<T> = {
  /** What a screen reader calls them */ label: string;
  all: T[];
  chosen: T | null;
  words: Record<string, string>;
  picture: (one: T) => ReactNode;
  onChoose: (one: T | null) => void;
};

/** One of them, or none: a second tap on the same one takes it off again. */
const OneOf = <T extends string>(props: OneOfProps<T>) => {
  const { label, all, chosen, words, picture, onChoose } = props;
  return (
    <div role="group" aria-label={label} className="cut cast flex min-w-0 flex-wrap bg-shell">
      {all.map((one) => (
        <button
          key={one}
          type="button"
          aria-pressed={one === chosen}
          onClick={() => {
            onChoose(one === chosen ? null : one);
          }}
          className="cut flex min-h-12 items-center gap-1.5 px-2.5 py-1.5 xl:gap-2 xl:px-3.5 leading-tight font-bold text-ink transition-colors duration-150 hover:bg-pink aria-pressed:bg-yolk aria-pressed:shadow-[inset_0_0_0_3px_var(--color-ink)]"
        >
          <span className="w-5 shrink-0 xl:w-6">{picture(one)}</span>
          {words[one]}
        </button>
      ))}
    </div>
  );
};

type ChoicesProps = {
  /** The subjects that are switched on */ subjects: Subject[];
  subject: Subject | null;
  level: Level | null;
  words: string;
  onChange: (change: { subject?: Subject | null; level?: Level | null; words?: string }) => void;
  /** How many were found */ children: ReactNode;
};
const ALL_LEVELS = Object.keys(LEVELS) as Level[];

/** What to look for. Each has a small egg, so they also say how to read the eggs on the shelf. */
export const Choices = (props: ChoicesProps) => {
  const { subjects, subject, level, words, onChange, children } = props;
  return (
    <div role="search" className="flex flex-wrap items-center gap-x-5 gap-y-3">
      {subjects.length > 1 && (
        <OneOf
          label="Subject"
          all={subjects}
          chosen={subject}
          words={SUBJECTS}
          picture={(one) => <GameEgg subject={one} />}
          onChoose={(one) => {
            onChange({ subject: one });
          }}
        />
      )}
      <OneOf
        label="Level"
        all={ALL_LEVELS}
        chosen={level}
        words={LEVELS}
        picture={(one) => <GameEgg subject={subject ?? FIRST_SUBJECT} level={one} />}
        onChoose={(one) => {
          onChange({ level: one });
        }}
      />
      <WordBox
        words={words}
        onAsk={(now) => {
          onChange({ words: now });
        }}
      />
      {children}
    </div>
  );
};

/** They've stopped typing for so long */
const PAUSE_MS = 400;

/** It looks for the word when they pause, so there's nothing to press. */
function WordBox({ words, onAsk }: { words: string; onAsk: (words: string) => void }) {
  const [typed, setTyped] = useState(words);
  const [known, setKnown] = useState(words);
  const box = useRef<HTMLInputElement>(null);
  // Somebody else has emptied it, such as "Show every game".
  if (known !== words) {
    setKnown(words);
    if (typed.trim() !== words) setTyped(words);
  }
  const ask = useEffectEvent((now: string) => {
    if (now !== words) onAsk(now);
  });
  useEffect(() => {
    const later = setTimeout(() => {
      ask(typed.trim());
    }, PAUSE_MS);
    return () => {
      clearTimeout(later);
    };
  }, [typed]);
  return (
    <form
      className="relative min-w-0 flex-[1_1_13rem] sm:max-w-[24rem] sm:basis-[18rem]"
      onSubmit={(event) => {
        event.preventDefault();
        onAsk(typed.trim());
      }}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-[16px] w-[22px] -translate-y-1/2 stroke-ink"
      >
        <path
          d="M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0 -13M15.5 15.5L21 21"
          fill="none"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
      {/* The letters of our font are taller than one and a half lines. */}
      <input
        ref={box}
        type="search"
        aria-label="Look for a word"
        placeholder="Look for a word"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={MOST_LETTERS}
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
        className={`cut fill-in min-h-12 w-full py-1.5 ${typed ? "pr-[52px]" : "pr-2"} pl-[46px] leading-[1.75] text-ink placeholder:text-ink/75 [&::-webkit-search-cancel-button]:hidden`}
      />
      {typed && (
        <button
          type="button"
          aria-label="Clear the word"
          onClick={() => {
            setTyped("");
            onAsk("");
            box.current?.focus();
          }}
          className="cut absolute inset-y-0 right-0 grid w-[48px] place-items-center -outline-offset-3 outline-ink! hover:bg-pink"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="w-5">
            <path
              d="M5 5L19 19M19 5L5 19"
              className="stroke-ink"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </form>
  );
}
