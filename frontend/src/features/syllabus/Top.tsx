import { useId, type ReactNode } from "react";
import { Avatar, type AvatarName } from "../../ui/art/Avatar";
import { C } from "../../ui/art/paint";
import { Patterns } from "../../ui/art/Scenery";
import { Logo } from "../../ui/Logo";
import { PageHeading } from "../../ui/Page";
import { useGoOnFrom } from "../../ui/useGoOnFrom";
import type { Progress } from "../progress/marks";
import { NoMarks } from "../progress/NoMarks";

type TopProps = {
  title: ReactNode;
  /** The longest that the title gets on this page. It keeps that height, or a long name would push
      the years down when somebody comes back from another one. */ longest?: string;
  /** What the browser tab says */ tab: string;
  back: ReactNode;
  /** Whose page it is */ avatar: AvatarName;
  /** Null: there's no list, so nobody misses the marks. */ progress: Progress | null;
  /** What to look at: another subject, another year */ tools?: ReactNode;
  /** One line below the title */ children: ReactNode;
};

/**
 * The top of a page about what a child learns: a short strip of the meadow, so that the topics are
 * on the first screen too. Where there are other years to look at, the line below the title keeps its
 * height while we wait and from year to year. Otherwise the topics would move under a finger.
 */
export function Top({ title, longest, tab, back, avatar, progress, tools, children }: TopProps) {
  // The button that asks for the marks again goes when it worked.
  const line = useGoOnFrom<HTMLDivElement>(Boolean(progress?.wasAsked && !progress.isMissing));
  return (
    <div className="relative isolate overflow-clip pb-[clamp(26px,2.5vw,60px)]">
      <FarHill />
      <div className="gutter relative mx-auto max-w-(--page)">
        {/* On a computer the title stands between the two, so the topics are on the first screen.
            On a phone with large text even the button and the logo need a row each. */}
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 pt-3 lg:flex-nowrap lg:gap-x-6">
          {back}
          <span className="lg:order-last">
            <Logo />
          </span>
          <div className="w-full min-w-0 wrap-anywhere lg:w-auto lg:flex-1">
            <PageHeading tab={tab} size="strip">
              {/* Drawn by the style sheet, so nobody hears it or finds it. */}
              <span
                data-longest={longest}
                className="grid *:[grid-area:1/1] after:invisible after:[grid-area:1/1] after:content-[attr(data-longest)]"
              >
                <span>{title}</span>
              </span>
            </PageHeading>
          </div>
        </header>
        {/* Not beside the title: from year to year that changes its width, and once there was no room
            for both, so the years jumped away under the finger that had pressed one. */}
        {tools && <div className="mt-2.5">{tools}</div>}
        <div
          ref={line}
          data-sky
          tabIndex={-1}
          className={`mt-3 flex flex-col justify-center gap-2 lg:mr-[calc(150px*var(--big))] ${tools ? "min-h-[7.25rem] sm:min-h-[calc(48px*var(--big))]" : ""}`}
        >
          {children}
          {progress?.isMissing && <NoMarks {...progress} />}
        </div>
        {/* It stands on the edge of the ground, once there's room beside the words. */}
        <div className="absolute right-[max(20px,5vw)] -bottom-[calc(20px*var(--big))] h-[calc(72px*var(--big))] w-[calc(110px*var(--big))] max-lg:hidden">
          <Avatar name={avatar} />
        </div>
      </div>
    </div>
  );
}

/** The crest of the hill, in parts of the strip's own width and height, so it fits any screen. */
const CREST = "M0 .74C.1 .5 .24 .4 .4 .56C.56 .72 .74 .76 1 .4V1H0Z";

/** One hill under the sky. It's pale, because dark words stand on it. */
function FarHill() {
  const id = useId();
  return (
    <svg aria-hidden="true" className="scenery absolute inset-0 -z-10 size-full">
      <Patterns id={id} />
      <clipPath id={`${id}crest`} clipPathUnits="objectBoundingBox">
        <path d={CREST} />
      </clipPath>
      <g clipPath={`url(#${id}crest)`}>
        <rect width="100%" height="100%" fill={C.far} />
        <rect width="100%" height="100%" fill={`url(#${id}mark)`} />
      </g>
    </svg>
  );
}
