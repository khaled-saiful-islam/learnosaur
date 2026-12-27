import { useLayoutEffect, useRef, type ReactNode } from "react";
import { prefersStillness } from "./stillness";

type LandHeadingProps = {
  children: ReactNode;
  /** True when someone has just asked for this part, so bring them to it. */
  arriving: boolean;
};

/** The heading of a section of ground. The wide margin keeps the nests in view above it. */
export function LandHeading({ children, arriving }: LandHeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (!arriving) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ behavior: prefersStillness() ? "auto" : "smooth" });
  }, [arriving]);
  return (
    <h2 ref={heading} tabIndex={-1} className="scroll-mt-[40vh] text-[clamp(1.625rem,3vw,2.25rem)]">
      {children}
    </h2>
  );
}
