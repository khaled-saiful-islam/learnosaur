import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { Problem } from "./Field";

type TickProps = InputHTMLAttributes<HTMLInputElement> & {
  children: ReactNode;
  problem?: string | undefined;
};

/** A box to tick, with its words beside it. */
export function Tick({ children, problem, ...rest }: TickProps) {
  const id = useId();
  return (
    <div>
      <label className="flex items-start gap-4">
        <input
          type="checkbox"
          aria-invalid={Boolean(problem)}
          aria-describedby={problem ? id : undefined}
          className="peer size-9 flex-none appearance-none rounded-[9px_7px_10px_8px] bg-shell checked:bg-yolk aria-invalid:shadow-[0_0_0_4px_var(--color-verm)]"
          {...rest}
        />
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="pointer-events-none -ml-13 hidden size-9 flex-none p-1.5 peer-checked:block"
        >
          <path
            d="M4 13L10 19L20 5"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-ink"
          />
        </svg>
        <span>{children}</span>
      </label>
      <Problem id={id}>{problem}</Problem>
    </div>
  );
}
