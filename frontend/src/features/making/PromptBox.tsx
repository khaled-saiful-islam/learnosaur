import { useEffect, useId, useRef, type Ref } from "react";
import { useBusy } from "../../ui/Busy";
import { Button } from "../../ui/Button";
import { lengthOf, letters } from "../../ui/letters";
import { showAllOf } from "../../ui/showAllOf";
import { LONGEST_PROMPT } from "./builds";
import { LEVELS } from "../games/games";
import type { MakingWork } from "./draft";
import { Thinking } from "./Thinking";

/** Only say how many are left when it matters. */
const ALMOST = 40;

/**
 * `after:` writes the same words behind the box, unseen. So the box is always as high as its words,
 * in every browser, and nothing in it is cut off. For that, both need the same edge, room and text.
 */
const WORDS = "border-2 px-[18px] py-3.5 text-lg wrap-break-word whitespace-pre-wrap";
const SAME_WORDS =
  "after:border-2 after:px-[18px] after:py-3.5 after:text-lg after:wrap-break-word after:whitespace-pre-wrap";
const BEHIND_IT =
  "after:invisible after:col-start-1 after:row-start-1 after:min-w-0 after:content-[attr(data-words)]";

type PromptBoxProps = {
  work: MakingWork;
  /** Something they could write */ example: string;
  /** Goals alone are enough, so this may stay empty. */ optional: boolean;
  onChange: (prompt: string) => void;
  /** Ask for an idea */ suggest: () => void;
  thinking: boolean;
  /** They took something back, and go on from there. */ onBack: () => void;
  /** The ID of what the server says is wrong with it */ wrong: string | null;
  ref: Ref<HTMLTextAreaElement>;
};

/** What the game should be about, in the parent's own words or in an idea of ours. */
export function PromptBox(props: PromptBoxProps) {
  const { work, example, optional, onChange, suggest, thinking, onBack, wrong, ref } = props;
  const { before, isIdea, ideaIsFor, otherIdea } = work;
  const { prompt, subject, level } = work.draft;
  const id = useId();
  const { busy } = useBusy();
  const left = LONGEST_PROMPT - lengthOf(prompt);
  const placeholder = `For example: ${example}`;
  const section = useRef<HTMLElement>(null);
  /** What was in the box when they asked for an idea */
  const asked = useRef<string | null>(null);
  // On a phone the box may be behind the bar at the bottom, and then the button seems to do
  // nothing. The idea's goal comes above it, so look again when it's there.
  useEffect(() => {
    const hasArrived = asked.current !== null && !thinking && prompt !== asked.current;
    if ((thinking && asked.current === null) || hasArrived) showAllOf(section.current);
    asked.current = thinking ? prompt : null;
  }, [thinking, prompt]);
  return (
    <section ref={section} className="scroll-mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <label htmlFor={id} className="font-display text-2xl leading-tight">
          What should it be about?
        </label>
        <Button onClick={suggest} aria-disabled={busy || thinking}>
          {isIdea ? "Another idea" : "Suggest an idea"}
        </Button>
      </div>
      {/* The space at the end gives a new line its height as soon as they begin it. */}
      <div
        data-words={`${prompt || placeholder} `}
        className={`grid grid-cols-[minmax(0,1fr)] ${BEHIND_IT} ${SAME_WORDS}`}
      >
        <textarea
          ref={ref}
          id={id}
          rows={4}
          value={prompt}
          readOnly={busy || thinking}
          aria-invalid={left < 0 || wrong !== null}
          aria-describedby={wrong ? `${wrong} ${id}note` : `${id}note`}
          placeholder={placeholder}
          onChange={({ target }) => {
            onChange(target.value);
          }}
          className={`cut col-start-1 row-start-1 block min-h-[8.5rem] w-full resize-none overflow-hidden border-ink bg-shell placeholder:text-hill aria-invalid:border-verm ${WORDS}`}
        />
        {thinking && <Thinking subject={subject} hasOwnWords={prompt.trim() !== "" && !isIdea} />}
      </div>
      <div
        id={`${id}note`}
        // While an idea is on its way the ways back are gone, but not the room they had.
        className={`mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 ${thinking && before !== null ? "min-h-12" : ""}`}
      >
        {!thinking && (
          <>
            {left > ALMOST && optional && !prompt && <p>You can leave this empty.</p>}
            {left >= 0 && left <= ALMOST && <p>{letters(left)} left</p>}
            {left < 0 && <p className="font-bold">That's {letters(-left)} too long.</p>}
            {ideaIsFor && (
              <p className="max-w-[60ch]">
                This idea was written for {LEVELS[ideaIsFor]}. Tap “Another idea” for one at{" "}
                {LEVELS[level]} level.
              </p>
            )}
            {before !== null && prompt && !ideaIsFor && <p>You can change anything in it.</p>}
            {otherIdea && (
              <Back
                onClick={() => {
                  work.showOther();
                  onBack();
                }}
              >
                {otherIdea === "newer" ? "The newer one" : "The one before"}
              </Back>
            )}
            {before && (
              <Back
                onClick={() => {
                  work.putBack();
                  onBack();
                }}
              >
                Put my own words back
              </Back>
            )}
          </>
        )}
      </div>
    </section>
  );
}

const Back = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <button
    type="button"
    onClick={onClick}
    className="min-h-12 font-bold underline decoration-2 underline-offset-4"
  >
    {children}
  </button>
);
