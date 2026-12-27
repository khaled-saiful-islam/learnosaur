import type { ReactNode } from "react";
import { Scenery } from "../../ui/art/Scenery";
import { LOOKS } from "../../ui/Button";
import { Logo } from "../../ui/Logo";
import { PageHeading } from "../../ui/Page";
import { Link } from "../../ui/route";

export const ForParents = ({ to = "/parent" }: { to?: string }) => (
  <Link to={to} className={`${LOOKS.child} grid place-items-center`}>
    For parents
  </Link>
);

type ChildPageProps = {
  tab: string;
  title: ReactNode;
  /** What to do here, or what just went wrong. */
  lead: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  /** The title holds a long name, and what's below it still has to fit. */
  long?: boolean;
  children: ReactNode;
};

/** One screen of meadow, with everything a child needs on it. */
export const ChildPage = ({
  tab,
  title,
  lead,
  left,
  right,
  long = false,
  children,
}: ChildPageProps) => (
  <main className="relative isolate flex min-h-dvh flex-col overflow-clip">
    <Scenery sun="middle" />
    <header className="gutter mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 py-3.5">
      {left ?? <Logo />}
      {right}
    </header>
    <div className="gutter pt-1 text-center">
      <PageHeading tab={tab} size={long ? "small" : "large"}>
        {title}
      </PageHeading>
      <div className="mt-2 grid min-h-12 place-content-center text-xl text-balance">{lead}</div>
    </div>
    {children}
  </main>
);
