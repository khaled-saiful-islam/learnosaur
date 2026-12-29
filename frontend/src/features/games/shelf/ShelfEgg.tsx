import type { ComponentProps, ReactNode } from "react";
import { Link } from "../../../ui/route";
import { EggInPlace } from "./EmptyPlace";
import { WORDS, type ShelfGame } from "./words";

type ShelfEggProps = {
  game: ShelfGame;
  /** Its page */ to: string;
  /** One line under its title */ facts: ReactNode;
  /** It's being carried somewhere, so only its place is left. */ isAway: boolean;
  /** What lets it be picked up */ hold: Partial<ComponentProps<"a">>;
  /** The button below it */ children?: ReactNode;
};

/**
 * One game on a shelf: its egg, its words and a button. They take three rows of the shelf's own
 * grid, so all words and all buttons of a row start at the same height. A tap opens its page.
 */
export const ShelfEgg = ({ game, to, facts, isAway, hold, children }: ShelfEggProps) => (
  <>
    <Link
      to={to}
      draggable={false}
      {...hold}
      // Without a limit Chrome makes it as wide as its longest line would be.
      className={`group row-span-2 grid max-w-full grid-rows-subgrid justify-items-center outline-offset-4 select-none [-webkit-touch-callout:none] ${hold.onPointerDown ? "cursor-grab" : ""}`}
    >
      {/* Its foot is behind the straw. */}
      <span className="-mb-0.5 w-(--egg) max-w-full self-end">
        <span
          // The movement between pages finds the egg by what the next address names.
          data-egg={to.slice(to.indexOf("#") + 1)}
          className="block origin-bottom transition-[rotate,translate] duration-200 group-hover:-translate-y-1 group-hover:-rotate-6"
        >
          <EggInPlace game={game} isAway={isAway} />
        </span>
      </span>
      <span className={`mt-1.5 block transition-opacity ${WORDS} ${isAway ? "opacity-60" : ""}`}>
        <b className="block">{game.title}</b> {facts}
      </span>
    </Link>
    {children}
  </>
);
