import type { ReactNode } from "react";
import { Fronds } from "../../ui/art/Frond";
import { Scenery } from "../../ui/art/Scenery";
import { PageHeading } from "../../ui/Page";

type ParentSkyProps = {
  title: ReactNode;
  /** What the browser tab says */ tab: string;
  header: ReactNode;
  /** Not where the golden egg gives the light */ sun?: boolean;
  children: ReactNode;
};

/** The top of a parent's page: the meadow, with the nests in front of the sun. */
export const ParentSky = ({ title, tab, header, sun = true, children }: ParentSkyProps) => (
  <div className="relative isolate overflow-clip pb-[clamp(40px,7vw,90px)]">
    <Scenery sun={sun ? "middle" : "none"} />
    <header className="gutter mx-auto flex max-w-(--page) flex-wrap items-center justify-between gap-3 py-3.5">
      {header}
    </header>
    <div className="gutter relative z-10 pt-2 text-center wrap-anywhere">
      <PageHeading tab={tab}>{title}</PageHeading>
    </div>
    {children}
    <Fronds />
  </div>
);
