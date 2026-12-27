import type { ButtonHTMLAttributes } from "react";

const PRESS = "cut transition-[background,scale] duration-150 active:scale-97";

/** Flat pieces of cut paper. `main` is the one thing to do on a screen. */
export const LOOKS = {
  main: `${PRESS} min-h-15 bg-yolk px-7 py-3 font-display text-[1.375rem] leading-tight text-ink hover:bg-sun`,
  light: `${PRESS} min-h-12 bg-shell px-5 py-2.5 text-ink hover:bg-pink`,
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOKS };

export const Button = ({ look = "light", className = "", ...rest }: ButtonProps) => (
  <button type="button" className={`${LOOKS[look]} ${className}`} {...rest} />
);
