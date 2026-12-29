import { useId, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { FlatStone, Track } from "../../ui/art/Track";
import { FrontLand } from "../../ui/art/Valley";
import { tapTime, useSecondTap } from "../games/boards/useSecondTap";
import { SUBJECTS } from "../games/games";
import { pagesOf, startsOf, type ChildsGame } from "./childsGames";
import { buttonFor, EggOf, StarsOf, type EggHandlers } from "./GameOnEgg";
import { useFits } from "./useFits";

type PathProps = EggHandlers & {
  games: ChildsGame[];
  /** The path opens where this one stands, for a child who comes back from it. */
  startAt: string | undefined;
};

/** All the other games, standing along a path. An arrow at its end goes on to the next ones. */
export function Path({ games, startAt, ...handlers }: PathProps) {
  const heading = useId();
  const { path, fits } = useFits(games.length);
  const pages = pagesOf(games, fits);
  const starts = startsOf(pages);
  // Which egg is first, not which page: a screen of another width has other pages.
  const [first, setFirst] = useState(() => games.findIndex(({ id }) => id === startAt));
  const now = Math.max(
    0,
    starts.findLastIndex((start) => start <= first),
  );
  const [hasWalked, setWalked] = useState(false);
  const eggs = useRef<HTMLDivElement>(null);
  const isSecondTap = useSecondTap();

  function walkTo(page: number, tap: MouseEvent<HTMLElement>) {
    // Otherwise a child who taps everything twice would pass by a whole page of eggs.
    if (isSecondTap("arrow", tapTime(tap))) return;
    const arrow = tap.currentTarget;
    flushSync(() => {
      setWalked(true);
      setFirst(starts[page] ?? 0);
    });
    // At the end of the path the arrow is gone. The keyboard goes on from the first egg there.
    if (!arrow.isConnected)
      eggs.current?.querySelector<HTMLElement>("ul:not([aria-hidden]) button")?.focus();
  }

  const from = starts[now] ?? 0;
  return (
    <section
      aria-labelledby={heading}
      className="valley-path on-dark relative isolate bg-land text-shell"
    >
      {/* Where there are few eggs, something else grows beside the path. */}
      <FrontLand ferns={games.length < 5} />
      <h2 id={heading} className="sr-only">
        More games
      </h2>
      <div className="gutter mx-auto w-full max-w-(--page)">
        <div
          ref={path}
          className="valley-row"
          data-wide={fits.isWide && pages.length > 1}
          data-rows={fits.rows}
        >
          {/* All pages lie in the same place, so the page is as high as the highest one and nothing
              moves under a finger. */}
          <div ref={eggs} className="valley-pages grid">
            {pages.map((page, i) => (
              <ul
                key={starts[i]}
                aria-hidden={i === now ? undefined : true}
                className={`isolate col-start-1 row-start-1 flex flex-wrap content-start justify-center ${i === now ? "" : "invisible"}`}
              >
                {page.map((game, place) => (
                  <Stone
                    key={game.id}
                    game={game}
                    column={place % fits.across}
                    across={fits.rows === 1 ? page.length : fits.across}
                    arrives={hasWalked && i === now ? place : null}
                    {...handlers}
                  />
                ))}
              </ul>
            ))}
          </div>
          {now > 0 && (
            <Arrow
              name="Games before these"
              way="back"
              onWalk={(tap) => {
                walkTo(now - 1, tap);
              }}
            />
          )}
          {now < pages.length - 1 && (
            <Arrow
              name="More games"
              way="next"
              onWalk={(tap) => {
                walkTo(now + 1, tap);
              }}
            />
          )}
        </div>
      </div>
      {pages.length > 1 && (
        <p role="status" className="sr-only">
          {`Games ${String(from + 1)} to ${String(from + (pages[now]?.length ?? 0))} of ${String(games.length)}`}
        </p>
      )}
    </section>
  );
}

type StoneProps = EggHandlers & {
  game: ChildsGame;
  column: number;
  /** How many places its row has */ across: number;
  /** Its place among the ones that have just come into view */ arrives: number | null;
};

/** One egg on its stepping stone, with its name below */
function Stone({ game, column, across, arrives, ...handlers }: StoneProps) {
  const isLow = column % 2 === 1;
  return (
    <li
      className="valley-stone relative flex justify-center px-1.5"
      style={{ ["--across" as string]: across }}
      data-low={isLow}
    >
      {column === 0 && <Track />}
      <button
        {...buttonFor(game, handlers)}
        className={`group relative grid w-full max-w-60 cursor-pointer content-start justify-items-center text-center text-[1.0625rem] leading-snug outline-offset-4 xl:text-lg select-none ${arrives === null ? "" : "animate-pop"}`}
        style={arrives === null ? undefined : { animationDelay: `${String(arrives * 50)}ms` }}
      >
        <span className="valley-egg relative">
          <FlatStone />
          <span className="relative block transition-[rotate] duration-200 group-hover:-rotate-4">
            <EggOf game={game} isChosen={handlers.chosen === game.id} />
          </span>
        </span>
        <b className="mt-[calc(24px*var(--big))] max-w-full wrap-anywhere">{game.title}</b>
        <span className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
          {SUBJECTS[game.subject]}
          {game.is_new ? <NewTag /> : <StarsOf game={game} />}
        </span>
      </button>
    </li>
  );
}

const NewTag = () => <span className="cut bg-shell px-2.5 font-bold text-ink">New</span>;

type ArrowProps = {
  name: string;
  way: "back" | "next";
  onWalk: (tap: MouseEvent<HTMLElement>) => void;
};

/** A large round stone at the end of the path */
const Arrow = ({ name, way, onWalk }: ArrowProps) => (
  <button
    type="button"
    aria-label={name}
    onClick={onWalk}
    data-way={way}
    className="valley-arrow cast grid place-items-center rounded-full bg-shell transition-[background,scale] duration-150 hover:bg-yolk active:scale-95"
  >
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`w-1/2 fill-none stroke-ink stroke-4 ${way === "back" ? "-scale-x-100" : ""}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 12H19M12.500 5L19.500 12L12.500 19" />
    </svg>
  </button>
);
