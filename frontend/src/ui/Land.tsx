import type { ReactNode } from "react";

const GROUNDS = {
  hill: {
    look: "bg-hill",
    edge: "fill-hill",
    shape: "M0 92V46C240 -6 470 4 720 40C960 74 1200 60 1440 14V92Z",
  },
  land: {
    look: "bg-land",
    edge: "fill-land",
    shape: "M0 92V46C240 -6 470 4 720 40C960 74 1200 60 1440 14V92Z",
  },
  soil: {
    look: "bg-soil",
    edge: "fill-soil",
    shape: "M0 92V22C260 70 520 66 760 34C1000 2 1240 16 1440 52V92Z",
  },
};

type LandProps = { children: ReactNode; ground?: keyof typeof GROUNDS; className?: string };

/** A section of ground. Its top edge is a curve that rises over whatever is above it. */
export function Land({ children, ground = "land", className = "" }: LandProps) {
  const { look, edge, shape } = GROUNDS[ground];
  return (
    <section className={`on-dark relative text-shell ${look} ${className}`}>
      <svg
        viewBox="0 0 1440 90"
        preserveAspectRatio="none"
        aria-hidden="true"
        className={`absolute bottom-[calc(100%-1px)] left-0 h-[clamp(34px,6vw,80px)] w-full overflow-visible ${edge}`}
      >
        <path d={shape} className="-translate-y-2 fill-plum opacity-15" />
        <path d={shape} />
      </svg>
      <div className="gutter mx-auto w-full max-w-[1280px]">{children}</div>
    </section>
  );
}
