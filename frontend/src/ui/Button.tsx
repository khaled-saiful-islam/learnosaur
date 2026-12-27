import type { ButtonHTMLAttributes } from "react";
import { useBusy } from "./Busy";

/** A button that has to wait fades, but only if the wait is long enough to notice. */
const PRESS =
  "cut transition-[background,scale,opacity] duration-150 active:scale-97 aria-disabled:opacity-60 aria-disabled:delay-400";

/** Flat pieces of cut paper. `main` is the one thing to do on a screen. */
export const LOOKS = {
  main: `${PRESS} min-h-15 bg-yolk px-7 py-3 font-display text-[1.375rem] leading-tight text-ink hover:bg-sun`,
  /** Deletes something for good. */
  danger: `${PRESS} min-h-12 bg-verm-deep px-5 py-2.5 font-bold text-shell hover:bg-verm-deep/80`,
  /** For small hands, in the children's area. */
  child: `${PRESS} min-h-16 bg-shell px-5 py-3 text-lg text-ink hover:bg-pink`,
  light: `${PRESS} min-h-12 bg-shell px-5 py-2.5 text-ink hover:bg-pink`,
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOKS };

/** Does nothing while something is being saved. A form's own button is held back by `useSave`. */
export function Button({ look = "light", className = "", onClick, ...rest }: ButtonProps) {
  const { busy } = useBusy();
  return (
    <button
      type="button"
      aria-disabled={busy}
      onClick={busy ? undefined : onClick}
      className={`${LOOKS[look]} ${className}`}
      {...rest}
    />
  );
}
