import { useId, type ReactNode } from "react";
import { useMe } from "../../api/me";
import { Fronds } from "../../ui/art/Frond";
import { Hills, Patterns, Sun } from "../../ui/art/Scenery";
import { Logo } from "../../ui/Logo";
import { PageHeading } from "../../ui/Page";
import { goLeft, goRight, goTo, Link } from "../../ui/route";

/** The two ways in. They look the same on every page, so nobody has to search for theirs. */
const WAYS_IN = [
  { who: "parents", to: "/sign-in", label: "Parents", go: goLeft, column: "col-start-1" },
  { who: "children", to: "/play", label: "Children", go: goRight, column: "col-start-2" },
] as const;

type FrontDoorProps = {
  who: (typeof WAYS_IN)[number]["who"];
  tab: string;
  title: string;
  /** Large words in the sky. They only welcome: what to do is always on the paper. */
  welcome: string;
  /** What stands on the meadow. */
  picture: ReactNode;
  children: ReactNode;
};

/**
 * Everything there is to do before anybody is in (D-31). The whole page is one picture: the sun
 * comes up behind a nest on a hill, and the one job is on a sheet of paper that stands beside it.
 * On a phone the nest looks out from behind the paper.
 *
 * From one tab to the other nothing moves but the words. So every paper is as tall as the one with
 * the numbers. Only "Create your account" needs more, and very large text: then it all glides
 * (`ui/move.ts`). What changes has a name in `data-door` (`index.css`).
 */
export const FrontDoor = ({ who, tab, title, welcome, picture, children }: FrontDoorProps) => {
  const isIn = useMe().role === "child";
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-clip">
      <header className="gutter py-3.5 text-center">
        <Logo />
      </header>
      {/* Side by side only where both have room. In rem, so large text counts too. */}
      <div className="gutter @container grid w-full flex-1 justify-items-center pb-10 low:max-lg:pb-2.5 max-lg:content-start sm:max-lg:pt-[5vh] lg:items-center lg:pb-[clamp(1rem,9vh-1.5rem,6rem)]">
        <div className="relative grid w-full max-w-[27.5rem] @[54rem]:max-w-[74rem] @[54rem]:grid-cols-[1.12fr_1fr] @[54rem]:items-end @[54rem]:gap-x-[clamp(2rem,5vw,5rem)]">
          {/* On a phone the hill begins under the nest, on a wide screen at the foot of them both. */}
          <div
            data-door="sky"
            className="grid content-end items-end @max-[54rem]:relative @max-[54rem]:min-h-8 @max-[54rem]:grid-cols-[auto_1fr] @max-[54rem]:gap-x-5 @max-[54rem]:px-3 @min-[34rem]:-mx-16 @[54rem]:mx-0 @[54rem]:justify-items-center @[54rem]:text-center"
          >
            <Ground />
            {/* In front of the nest. Behind it, the browser draws the nest anew while the words move. */}
            <p
              data-in-the-sky
              data-door="words"
              className="relative z-1 pb-2.5 font-display text-[min(1.5rem+0.7vw,7vw)] leading-[1.08] text-balance low:@max-[54rem]:hidden @max-[54rem]:order-last @max-[54rem]:self-center @min-[34rem]:text-[2.375rem] @[54rem]:text-[clamp(2.75rem,4.6vw,4.25rem)] @[54rem]:max-w-[9em]"
            >
              {welcome}
            </p>
            <div className="relative -mb-1.5 w-[104px] low:@max-[54rem]:hidden @min-[34rem]:w-[208px] @[54rem]:mt-[clamp(4.5rem,12vh,7rem)] @[54rem]:mb-7 @[54rem]:w-[min(86%,25rem,44vh)]">
              <Sunrise />
              <div data-door="egg">{picture}</div>
            </div>
          </div>
          <div
            data-door="paper"
            className="on-paper cut cast relative bg-shell min-h-[calc(22.375rem+4*var(--key))] p-4 text-ink sm:min-h-[calc(23.375rem+4*var(--key))] sm:p-6 @[54rem]:flex @[54rem]:min-h-[calc(25rem+4*var(--key))] @[54rem]:flex-col @[54rem]:p-8"
          >
            <nav
              data-door="tabs"
              aria-label="Who's here?"
              className="cut grid grid-cols-2 gap-1.5 bg-sky p-1.5"
            >
              {WAYS_IN.map(
                ({ who: one, column }) =>
                  one === who && (
                    <span
                      key={one}
                      data-door="mark"
                      className={`cut row-start-1 bg-land ${column}`}
                    />
                  ),
              )}
              {WAYS_IN.map(({ who: one, to, label, go, column }) => (
                <Link
                  key={one}
                  to={to}
                  /* A child who's in finds their valley there, which is another page. */
                  go={isIn && one === "children" ? goTo : go}
                  aria-current={one === who ? "true" : undefined}
                  className={`cut relative row-start-1 grid min-h-13 place-items-center px-1 py-2 text-center font-display text-[min(1.25rem,6vw)] leading-tight transition-colors duration-150 hover:not-aria-[current]:bg-far aria-[current]:text-shell ${column}`}
                >
                  <span data-door="name">{label}</span>
                </Link>
              ))}
            </nav>
            <div data-door="job" className="px-1 pt-5 pb-1 sm:px-2 @[54rem]:my-auto">
              <PageHeading tab={tab} size="box">
                {title}
              </PageHeading>
              {children}
            </div>
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 -z-10">
        <Fronds />
      </div>
    </main>
  );
};

/** The hill they all stand on, as wide as the page. Its top is level where the nest and paper are. */
const FAR =
  "M0 -60C170 -150 330 -120 520 -46C700 8 800 -6 930 -58C1110 -150 1290 -136 1440 -66V600H0Z";
const NEAR = "M0 84C200 16 470 0 720 0S1250 8 1440 66V5000H0Z";

const Ground = () => {
  const id = useId();
  return (
    <svg
      viewBox="0 0 1440 600"
      aria-hidden="true"
      className="scenery pointer-events-none absolute top-[calc(100%-0.5rem)] left-1/2 -z-10 w-[max(100vw,60rem)] -translate-x-1/2 overflow-visible @[54rem]:top-[calc(100%-7rem)]"
    >
      <Patterns id={id} />
      <Hills id={id} far={FAR} near={NEAR} />
    </svg>
  );
};

/** The same sun as on every other page. It stands behind the hill. */
const Sunrise = () => (
  <svg
    viewBox="-200 -200 400 400"
    aria-hidden="true"
    className="pointer-events-none absolute top-1/2 left-1/2 -z-20 w-[122%] -translate-1/2 overflow-visible"
  >
    <Sun x={0} y={0} r={150} />
  </svg>
);

/** The other thing a parent may have come for. */
export const Instead = ({ ask, to, label }: { ask: string; to: string; label: string }) => (
  <p className="mt-6 flex flex-wrap items-center gap-x-3 border-t-2 border-far pt-3">
    {ask}
    <Link
      to={to}
      className="grid min-h-12 place-items-center font-bold underline decoration-2 underline-offset-4"
    >
      {label}
    </Link>
  </p>
);
