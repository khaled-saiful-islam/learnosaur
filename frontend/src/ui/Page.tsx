import { useLayoutEffect, useRef, type ReactNode } from "react";

const SIZES = {
  /** In a box that isn't as wide as the page */
  box: "text-[min(clamp(1.75rem,3vw,2.25rem),10vw)]",
  /** On one line of a short strip, on a phone too. Another title then moves nothing below it. */
  strip: "text-[min(1.4rem,10vw)] sm:text-[clamp(1.75rem,3vw,2.25rem)]",
  /** For a long name on a page that has to fit on one small screen */
  small: "text-[min(clamp(1.625rem,5.4vw,3.75rem),13vw)]",
  large: "text-[min(clamp(2.25rem,5.4vw,3.75rem),13vw)]",
  /** Beside the logo on a wide screen, so the page itself starts higher */
  row: "text-[min(clamp(2.25rem,5.4vw,3.75rem),13vw)] lg:text-[clamp(1.75rem,3.4vw,3rem)]",
  huge: "text-[min(clamp(3.125rem,9vw,6.5rem),17vw)]",
  /** A sentence with words to tap. They need room above and below. */
  sentence: "text-[min(clamp(1.875rem,3.6vw,2.875rem),9vw)] leading-[1.5] text-wrap",
};

type PageHeadingProps = { children: ReactNode; tab: string; size?: keyof typeof SIZES };

/** The page's heading. It also names the browser tab, and tells a screen reader the page changed. */
export function PageHeading({ children, tab, size = "large" }: PageHeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    document.title = `${tab} | Learnosaur`;
    heading.current?.focus();
  }, [tab]);
  return (
    <h1 ref={heading} tabIndex={-1} className={SIZES[size]}>
      {children}
    </h1>
  );
}
