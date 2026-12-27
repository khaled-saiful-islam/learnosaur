import { useId, useState, type InputHTMLAttributes } from "react";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  /** What to put right. Shown under the field, and read out with it. */
  problem?: string | undefined;
};

export const Problem = ({ id, children }: { id: string; children: string | undefined }) =>
  children ? (
    <p id={id} className="mt-1.5 font-bold">
      {children}
    </p>
  ) : null;

/** A phone that corrects words would change a password while it's shown. */
const AS_TYPED = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

/** A labelled box to type in, for dark land. A password gets a button that shows it. */
export function Field({ label, hint, problem, type = "text", ...rest }: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  const described = [hint && `${id}hint`, problem && `${id}problem`].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-display text-[1.3125rem] leading-tight">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={secret && shown ? "text" : type}
          aria-invalid={Boolean(problem)}
          aria-describedby={described || undefined}
          className={`cut min-h-14 w-full bg-shell px-5 py-3 text-lg text-ink aria-invalid:shadow-[0_0_0_4px_var(--color-verm)] ${secret ? "pr-[5.5rem]" : ""}`}
          {...(secret && AS_TYPED)}
          {...rest}
        />
        {secret && (
          <button
            type="button"
            aria-label={shown ? "Hide password" : "Show password"}
            onClick={() => {
              setShown(!shown);
            }}
            className="absolute inset-y-1 right-2 min-w-12 px-3 text-ink underline decoration-2 underline-offset-4 outline-offset-0! outline-ink!"
          >
            {shown ? "Hide" : "Show"}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}hint`} className="mt-1.5">
          {hint}
        </p>
      )}
      <Problem id={`${id}problem`}>{problem}</Problem>
    </div>
  );
}
