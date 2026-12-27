import { useId, type ReactNode } from "react";
import { Problem } from "./Field";

type Choice<T> = { value: T; label: string; picture?: ReactNode };

type ChoicesProps<T> = {
  legend: string;
  name: string;
  choices: Choice<T>[];
  value: T | null;
  problem?: string | undefined;
  onChange: (value: T) => void;
};

/** Pick one, by tapping it. Pictures stand in rows of three, or fewer if the text is larger. The one picked is yellow with a thick outline. */
export function Choices<T extends string | number>({
  legend,
  name,
  choices,
  value,
  problem,
  onChange,
}: ChoicesProps<T>) {
  const id = useId();
  const pictures = choices.some(({ picture }) => Boolean(picture));
  return (
    <fieldset role="radiogroup" aria-labelledby={`${id}legend`} aria-invalid={Boolean(problem)}>
      <legend id={`${id}legend`} className="mb-1.5 font-display text-[1.3125rem] leading-tight">
        {legend}
      </legend>
      <div
        className={
          pictures
            ? "grid grid-cols-[repeat(auto-fit,minmax(min(max(8.5rem,30%),100%),1fr))] gap-2.5"
            : "flex flex-wrap gap-2.5"
        }
      >
        {choices.map(({ value: each, label, picture }) => (
          <label
            key={each}
            className="cut relative grid min-h-14 min-w-12 flex-[0_1_3.5rem] place-content-center justify-items-center gap-1 bg-shell px-2.5 py-3 text-center leading-tight text-ink hover:bg-pink has-checked:bg-yolk has-checked:shadow-[inset_0_0_0_4px_var(--color-ink)] has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-yolk"
          >
            <input
              type="radio"
              name={name}
              value={each}
              checked={each === value}
              aria-describedby={problem ? `${id}problem` : undefined}
              onChange={() => {
                onChange(each);
              }}
              className="absolute inset-0 size-full cursor-pointer appearance-none outline-none"
            />
            {picture && <span className="block h-20 w-27">{picture}</span>}
            {label}
          </label>
        ))}
      </div>
      <Problem id={`${id}problem`}>{problem}</Problem>
    </fieldset>
  );
}
