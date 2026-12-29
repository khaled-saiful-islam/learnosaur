import { useId, type Ref } from "react";
import { useBusy } from "../../ui/Busy";
import { Button } from "../../ui/Button";
import { lengthOf, letters } from "../../ui/letters";
import { LONGEST_PROMPT } from "./builds";

/** Only say how many are left when it matters. */
const ALMOST = 40;

type PromptBoxProps = {
  /** Something they could write */ example: string;
  prompt: string;
  /** Goals alone are enough, so this may stay empty. */ optional: boolean;
  onChange: (prompt: string) => void;
  /** Ask for a prompt */ suggest: () => void;
  suggesting: boolean;
  /** What the parent had written before a suggestion took its place */ before: string | null;
  putBack: () => void;
  /** The ID of what the server says is wrong with it */ wrong: string | null;
  ref: Ref<HTMLTextAreaElement>;
};

/** What the game should be about, in the parent's own words or in suggested ones. */
export function PromptBox(props: PromptBoxProps) {
  const { example, prompt, optional, onChange, suggest, suggesting, before, putBack, wrong, ref } =
    props;
  const id = useId();
  const { busy } = useBusy();
  const left = LONGEST_PROMPT - lengthOf(prompt);
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <label htmlFor={id} className="font-display text-2xl leading-tight">
          What should it be about?
        </label>
        <Button onClick={suggest}>{suggesting ? "Thinking…" : "Suggest a prompt"}</Button>
      </div>
      <textarea
        ref={ref}
        id={id}
        rows={4}
        value={prompt}
        readOnly={busy}
        aria-invalid={left < 0 || wrong !== null}
        aria-describedby={wrong ? `${wrong} ${id}note` : `${id}note`}
        placeholder={`For example: ${example}`}
        onChange={({ target }) => {
          onChange(target.value);
        }}
        className="cut block field-sizing-content min-h-[8.5rem] w-full resize-none border-2 border-ink bg-shell px-[18px] py-3.5 text-lg placeholder:text-hill aria-invalid:border-verm"
      />
      <div id={`${id}note`} className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {left > ALMOST && optional && !prompt && <p>You can leave this empty.</p>}
        {left >= 0 && left <= ALMOST && <p>{letters(left)} left</p>}
        {left < 0 && <p className="font-bold">That's {letters(-left)} too long.</p>}
        {before !== null && (
          <>
            {prompt && <p>You can change anything in it.</p>}
            {before && (
              <button
                type="button"
                onClick={putBack}
                className="min-h-12 font-bold underline decoration-2 underline-offset-4"
              >
                Put my own words back
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
