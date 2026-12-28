import { useId } from "react";
import { lengthOf, letters } from "../../ui/letters";
import { LONGEST_REASON } from "./question";

/** Only say how many are left when it matters. */
const ALMOST = 40;

type ReasonProps = {
  why: string;
  problem: string | undefined;
  held: boolean;
  onChange: (why: string) => void;
};

/** Why the answer is right, in the words a child gets to read. */
export function Reason({ why, problem, held, onChange }: ReasonProps) {
  const id = useId();
  const left = LONGEST_REASON - lengthOf(why);
  return (
    <div className="max-w-[640px]">
      <label htmlFor={id} className="font-display text-2xl leading-tight">
        Why is it right?
      </label>
      <p id={`${id}hint`} className="mt-1">
        A child reads this after a wrong try.
      </p>
      <textarea
        id={id}
        name="why"
        rows={3}
        value={why}
        readOnly={held}
        aria-invalid={Boolean(problem)}
        aria-describedby={`${id}hint ${id}note`}
        onChange={({ target }) => {
          onChange(target.value.replaceAll(/\s*[\r\n]+\s*/g, " "));
        }}
        className="cut mt-3 block field-sizing-content min-h-[6.5rem] w-full resize-none bg-shell px-[18px] py-3.5 text-lg wrap-anywhere text-ink read-only:bg-far aria-invalid:shadow-[0_0_0_4px_var(--color-verm)]"
      />
      <p id={`${id}note`} className={`mt-1.5 min-h-[1.5em] ${problem ? "font-bold" : ""}`}>
        {problem ?? (left >= 0 && left <= ALMOST ? `${letters(left)} left` : "")}
      </p>
    </div>
  );
}
