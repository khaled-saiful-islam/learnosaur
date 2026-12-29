import type { ReactNode } from "react";

const DARK = "on-dark text-shell";
const GROUNDS = {
  /** Light, for what has to stand out from every layer of ground */
  mist: {
    look: "bg-sky",
    edge: "fill-sky",
    shape: "M0 92V22C260 70 520 66 760 34C1000 2 1240 16 1440 52V92Z",
  },
  hill: {
    look: `${DARK} bg-hill`,
    edge: "fill-hill",
    shape: "M0 92V46C240 -6 470 4 720 40C960 74 1200 60 1440 14V92Z",
  },
  land: {
    look: `${DARK} bg-land`,
    edge: "fill-land",
    shape: "M0 92V46C240 -6 470 4 720 40C960 74 1200 60 1440 14V92Z",
  },
  soil: {
    look: `${DARK} bg-soil`,
    edge: "fill-soil",
    shape: "M0 92V22C260 70 520 66 760 34C1000 2 1240 16 1440 52V92Z",
  },
};

type LandProps = { children: ReactNode; ground?: keyof typeof GROUNDS; className?: string };

/** A section of ground. Its top edge is a curve that rises over whatever is above it. */
export function Land({ children, ground = "land", className = "" }: LandProps) {
  const { look, edge, shape } = GROUNDS[ground];
  return (
    <section className={`relative ${look} ${className}`}>
      <svg
        viewBox="0 0 1440 90"
        preserveAspectRatio="none"
        aria-hidden="true"
        data-edge
        className={`absolute bottom-[calc(100%-1px)] left-0 h-[clamp(34px,6vw,80px)] w-full overflow-visible ${edge}`}
      >
        <path d={shape} className="-translate-y-2 fill-plum opacity-15" />
        <path d={shape} />
      </svg>
      <div className="gutter mx-auto w-full max-w-(--page)">{children}</div>
    </section>
  );
}
