import type { ReactNode } from "react";
import { Scenery } from "../../ui/art/Scenery";
import { LOOKS } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { PageHeading } from "../../ui/Page";
import { Link } from "../../ui/route";

/** On wide screens, whatever stands on the land is in front of the sun. */
const PLACES = {
  /** One drawing. It may stand behind the words if there's little room. */
  drawing:
    "mx-auto mt-auto w-[min(58vw,250px)] pt-5 pb-[clamp(26px,4vw,40px)] lg:absolute lg:bottom-0 lg:left-[77%] lg:w-[clamp(250px,25vw,400px)] lg:-translate-x-1/2",
  /** The children's nests, with words of their own. The land grows until they fit. */
  nests:
    "px-4 pt-4 pb-[clamp(34px,5vw,84px)] lg:col-start-1 lg:row-start-2 lg:ml-[77%] lg:w-[clamp(400px,37vw,600px)] lg:-translate-x-1/2 lg:self-end lg:px-0",
};

type AccountPageProps = {
  tab: string;
  title: string;
  lead: string;
  /** The way to the other account page. */
  other: { to: string; label: string };
  /** What stands on the land, under the sun. */
  picture: ReactNode;
  place?: keyof typeof PLACES;
  children: ReactNode;
};

export const AccountPage = ({
  tab,
  title,
  lead,
  other,
  picture,
  place = "drawing",
  children,
}: AccountPageProps) => (
  <main className="flex min-h-dvh flex-col">
    {/* On wide screens the dark hill is never taller than the padding, so the words stay in the sky. */}
    <div
      className={`relative isolate flex flex-1 flex-col overflow-clip lg:min-h-[max(440px,34vw)] ${place === "nests" ? "lg:grid lg:grid-rows-[auto_1fr]" : "lg:pb-[13vw]"}`}
    >
      <Scenery />
      <header className="gutter mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 py-3.5">
        <Logo />
        <Link to={other.to} className={`${LOOKS.light} text-center`}>
          {other.label}
        </Link>
      </header>
      <div className="gutter mx-auto w-full max-w-[1280px] lg:col-start-1 lg:row-start-2">
        <div
          className={`pt-3 max-lg:text-center ${place === "nests" ? "lg:w-[46%]" : "lg:w-[56%]"}`}
        >
          <PageHeading tab={tab}>{title}</PageHeading>
          <p className="mt-3 text-[1.1875rem]">{lead}</p>
        </div>
      </div>
      <div className={PLACES[place]}>{picture}</div>
    </div>
    <Land className="pt-5 pb-14">{children}</Land>
  </main>
);
