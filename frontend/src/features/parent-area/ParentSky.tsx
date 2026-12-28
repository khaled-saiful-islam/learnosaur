import type { ReactNode } from "react";
import { Fronds } from "../../ui/art/Frond";
import { Scenery } from "../../ui/art/Scenery";
import { PageHeading } from "../../ui/Page";

type ParentSkyProps = {
  title: ReactNode;
  /** What the browser tab says */ tab: string;
  header: ReactNode;
  children: ReactNode;
};

/** The top of a parent's page: the meadow, with the nests in front of the sun. */
export const ParentSky = ({ title, tab, header, children }: ParentSkyProps) => (
  <div className="relative isolate overflow-clip pb-[clamp(40px,7vw,90px)]">
    <Scenery sun="middle" />
    <header className="gutter mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 py-3.5">
      {header}
    </header>
    <div className="gutter pt-2 text-center wrap-anywhere">
      <PageHeading tab={tab}>{title}</PageHeading>
    </div>
    {children}
    <Fronds />
  </div>
);
