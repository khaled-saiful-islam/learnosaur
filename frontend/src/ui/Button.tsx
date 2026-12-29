import type { ComponentProps } from "react";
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
  /** On dark ground or paper, for what isn't needed often or is there many times. */
  quiet: `${PRESS} inline-flex min-h-12 items-center justify-center border-2 border-shell/40 px-4 py-2 leading-tight font-bold hover:border-shell hover:bg-shell hover:text-ink`,
};

type ButtonProps = ComponentProps<"button"> & {
  look?: keyof typeof LOOKS;
  /** It works while something else is being sent too. */ always?: boolean;
};

/** Does nothing while something is being saved. A form's own button is held back by `useSave`. */
export function Button({
  look = "light",
  always = false,
  className = "",
  onClick,
  ...rest
}: ButtonProps) {
  const waits = useBusy().busy && !always;
  return (
    <button
      type="button"
      aria-disabled={waits}
      onClick={waits ? undefined : onClick}
      className={`${LOOKS[look]} ${className}`}
      {...rest}
    />
  );
}
