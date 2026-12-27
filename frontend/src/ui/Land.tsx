import type { ReactNode } from "react";

const EDGE = "M0 92V46C240 -6 470 4 720 40C960 74 1200 60 1440 14V92Z";

/** A section of ground. Its top edge is a curve that rises over whatever is above it. */
export const Land = ({ children }: { children: ReactNode }) => (
  <section className="on-dark relative bg-land text-shell">
    <svg
      viewBox="0 0 1440 90"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute bottom-[calc(100%-1px)] left-0 h-[clamp(34px,6vw,80px)] w-full overflow-visible fill-land"
    >
      <path d={EDGE} className="-translate-y-2 fill-plum opacity-15" />
      <path d={EDGE} />
    </svg>
    {children}
  </section>
);
