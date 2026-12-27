import { useEffect, useRef } from "react";

/** The page's heading. It also names the browser tab, and tells a screen reader the page changed. */
export function PageHeading({ children, tab }: { children: string; tab: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${tab} | Learnosaur`;
    heading.current?.focus();
  }, [tab]);
  return (
    <h1 ref={heading} tabIndex={-1} className="text-[min(clamp(2.25rem,5.4vw,3.75rem),13vw)]">
      {children}
    </h1>
  );
}
