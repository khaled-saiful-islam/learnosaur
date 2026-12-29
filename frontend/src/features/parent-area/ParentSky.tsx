import type { ReactNode } from "react";
import { Fronds } from "../../ui/art/Frond";
import { Scenery } from "../../ui/art/Scenery";
import { PageHeading } from "../../ui/Page";

type ParentSkyProps = {
  title: ReactNode;
  /** What the browser tab says */ tab: string;
  header: ReactNode;
  /** Not where the golden egg gives the light */ sun?: boolean;
  /**
   * On a wide screen the title stands between the two things in the header, and the sky ends lower.
   * So there's room for what comes below it. That ground then rises less, or it'd cover the signs.
   */
  isLow?: boolean;
  children: ReactNode;
};

/** The top of a parent's page: the meadow, with the nests in front of the sun. */
export const ParentSky = ({
  title,
  tab,
  header,
  sun = true,
  isLow = false,
  children,
}: ParentSkyProps) => (
  <div
    className={`relative isolate overflow-clip pb-[clamp(40px,7vw,90px)] ${isLow ? "lg:pb-[calc(44px*var(--big))] lg:[&+section>[data-edge]]:h-[calc(46px*var(--big))]" : ""}`}
  >
    <Scenery sun={sun ? "middle" : "none"} />
    <div
      className={
        isLow
          ? "lg:gutter mx-auto max-w-(--page) lg:grid lg:grid-cols-[1fr_minmax(0,auto)_1fr] lg:items-center lg:gap-x-6 lg:py-3.5"
          : ""
      }
    >
      <header
        className={`gutter mx-auto flex max-w-(--page) flex-wrap items-center justify-between gap-3 py-3.5 ${isLow ? "lg:contents" : ""}`}
      >
        {header}
      </header>
      <div
        className={`gutter relative z-10 pt-2 text-center wrap-anywhere ${isLow ? "lg:col-start-2 lg:row-start-1 lg:p-0" : ""}`}
      >
        <PageHeading tab={tab} size={isLow ? "row" : "large"}>
          {title}
        </PageHeading>
      </div>
    </div>
    {children}
    <Fronds />
  </div>
);
