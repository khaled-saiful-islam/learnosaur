import type { ReactNode } from "react";
import type { ChildAnswers } from "../children/ChildForm";
import { ChildNest, MOST_EGGS, type Target } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import { BOTH, placeIs, type Place } from "../games/dragging/places";
import { useKeepsStill, type Carried, type useEggDrag } from "../games/dragging/useEggDrag";
import type { ParentsGame } from "../games/games";
import { EggInPlace, EmptyPlace } from "../games/shelf/EmptyPlace";
import type { Arrival } from "./useMoves";

export const MOST_CHILDREN = 2;
const NOBODY_YET = { nickname: "", avatar: null, year: null };

type NestsProps = {
  family: FamilyChild[];
  gamesOf: (child: FamilyChild) => ParentsGame[];
  /** The child whose nest is open. Without one, the empty nest is. */ open:
    FamilyChild | undefined;
  /** What someone is changing in the nest that's open */ draft: ChildAnswers | null;
  onOpen: (child: FamilyChild) => void;
  onOpenEmpty: () => void;
  carried: Carried | null;
  /** `nest` is the one it lies in. */
  hold: (game: ParentsGame, nest: Place) => ReturnType<ReturnType<typeof useEggDrag>["hold"]>;
  arrived: Arrival | null;
  /** The way to a new game. It stands between the nests. */ children: ReactNode;
};

/** The nests in the meadow, with the egg between them. A carried game can go into each. */
export function Nests(props: NestsProps) {
  const { family, open, draft, onOpen, onOpenEmpty, carried, children } = props;
  const [first] = family;
  const keepsStill = useKeepsStill<HTMLDivElement>();
  const targetOf = (place: Place): Target | undefined => {
    if (!carried?.isHeld) return undefined;
    if (carried.over === place) return "over";
    return carried.places.includes(place) ? "ready" : "no";
  };
  return (
    // The egg stands between the nests where there's room. In rem, so large text counts too.
    <div ref={keepsStill} className="@container">
      <div
        className={`mx-auto mt-4 grid max-w-[calc(var(--page)*0.94)] items-end justify-items-center gap-x-2.5 gap-y-3 px-4 @[46rem]:mt-0 @[46rem]:[--dino:clamp(120px,min(16vw,25svh),350px)] @[46rem]:[--nest:calc(var(--dino)*1.5)] ${first ? "nests @[46rem]:grid-cols-[1fr_auto_1fr] @[46rem]:gap-x-[calc(60px*var(--big))]" : ""}`}
      >
        {first && <Middle target={targetOf(BOTH)}>{children}</Middle>}
        {family.map((child, i) => {
          const target = targetOf(child.id);
          return (
            <ChildNest
              key={child.id}
              className={i === 0 ? "@[46rem]:order-1" : "@[46rem]:order-3"}
              {...child}
              {...(child === open && draft)}
              place={child.id}
              target={target}
              {...eggsOf(child, target, props)}
              open={child === open}
              onOpen={() => {
                onOpen(child);
              }}
            />
          );
        })}
        {family.length < MOST_CHILDREN && (
          <ChildNest
            className="@[46rem]:order-3"
            {...NOBODY_YET}
            {...(!open && draft)}
            target={targetOf("")}
            open={!open}
            onOpen={onOpenEmpty}
          />
        )}
      </div>
    </div>
  );
}

/** What lies in one nest. Whatever came in last lies in front, so everybody sees it arrive. */
function eggsOf(
  child: FamilyChild,
  target: Target | undefined,
  { gamesOf, arrived, carried, hold }: NestsProps,
) {
  const games = gamesOf(child);
  const newest = arrived?.into.includes(child.id) ? arrived : null;
  const isNewest = ({ id }: ParentsGame) => id === newest?.id;
  const inOrder = [...games.filter(isNewest), ...games.filter((game) => !isNewest(game))];
  const eggs = inOrder.slice(0, MOST_EGGS).map((game) => {
    const arrives = newest?.flew ? "animate-land" : "animate-drop";
    return (
      <span
        key={game.id}
        {...hold(game, child.id)}
        className={`cursor-grab select-none [-webkit-touch-callout:none] ${isNewest(game) ? arrives : ""}`}
      >
        <EggInPlace game={game} isAway={carried?.game.id === game.id} />
      </span>
    );
  });
  const landing = (
    <span key="landing" data-landing>
      <EmptyPlace />
    </span>
  );
  return {
    count: games.length,
    happyAbout: games.some(isNewest) ? newest?.id : undefined,
    eggs: target === "over" ? [landing, ...eggs] : eggs,
  };
}

/** Between the nests is a place for both of them. The egg that stands there steps aside for it. */
const Middle = ({ target, children }: { target: Target | undefined; children: ReactNode }) => (
  <div
    {...placeIs(BOTH)}
    data-target={target}
    className="group/both relative col-span-full my-[calc(48px*var(--big))] flex w-full justify-center @[46rem]:order-2 @[46rem]:col-span-1 @[46rem]:mb-[calc(8px*var(--big))] @[46rem]:[&_a:only-child]:w-[max(9.5rem,min(17vw,24.5svh,340px))]"
  >
    <div
      className={`flex w-full justify-center transition-opacity duration-250 ${isFree(target) ? "opacity-0" : target ? "opacity-35" : ""}`}
    >
      {children}
    </div>
    {isFree(target) && (
      <span className="absolute inset-y-0 left-1/2 aspect-[100/130] -translate-x-1/2">
        <span className="relative flex size-full animate-pop items-center justify-center">
          <span className="absolute inset-0 transition-[scale] duration-250 motion-safe:group-data-[target=over]/both:scale-106">
            <EmptyPlace className="fill-shell/80 stroke-verm transition-[fill] duration-200 group-data-[target=over]/both:fill-sun" />
          </span>
          <span data-landing className="absolute inset-[26%]" />
          <span className="relative top-[5%] w-[76%] text-center font-display text-[min(1.5rem,5.4vw)] leading-tight text-ink md:text-[clamp(1.25rem,2vw,2.125rem)]">
            Put in both nests
          </span>
        </span>
      </span>
    )}
  </div>
);
const isFree = (target?: Target) => target === "ready" || target === "over";
