import type { ComponentProps, ReactNode } from "react";
import { goAcross, Link } from "../../ui/route";

type StripProps = {
  label: string;
  /** What the choices are, to read */ words?: string;
  children: ReactNode;
};

/** The other views of this page, on one strip of paper. */
export const Strip = ({ label, words, children }: StripProps) => (
  <nav aria-label={label} className="flex min-w-0 items-center gap-3 max-sm:gap-2">
    {words && (
      <span
        aria-hidden="true"
        className="font-display text-[1.3125rem] max-sm:text-base max-[375px]:hidden"
      >
        {words}
      </span>
    )}
    <ul className="cut cast flex flex-wrap bg-shell">{children}</ul>
  </nav>
);

type WayProps = ComponentProps<typeof Link> & { isHere: boolean };

/** One of them. The one we're looking at is painted. */
export const Way = ({ isHere, ...rest }: WayProps) => (
  <li>
    <Link
      go={goAcross}
      aria-current={isHere ? "page" : undefined}
      className="cut grid min-h-[calc(48px*var(--big))] min-w-[min(calc(48px*var(--big)),12.8vw)] place-content-center px-1 font-display text-[1.25rem] transition-colors duration-150 hover:bg-pink aria-[current]:bg-yolk aria-[current]:shadow-[inset_0_0_0_3px_var(--color-ink)]"
      {...rest}
    />
  </li>
);
