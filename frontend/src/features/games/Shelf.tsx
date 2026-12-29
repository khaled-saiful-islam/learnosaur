import { motion } from "motion/react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { range } from "../../ui/art/paint";
import { prefersStillness } from "../../ui/stillness";
import { gameAt } from "../changing/address";
import { Arrow, type Says } from "./shelf/Arrow";
import { ShelfEgg } from "./shelf/ShelfEgg";
import { Straw } from "./shelf/Straw";
import { useFit } from "./shelf/useFit";
import { usePages, type Way } from "./shelf/usePages";
import { useSwipe } from "./shelf/useSwipe";
import { Facts, FACTS, factsOf, Line, WORDS, type ShelfGame } from "./shelf/words";

type ShelfProps<T> = {
  /** Which shelf this is, for whoever comes back to it */ name: string;
  /** What a screen reader calls the list */ label: string;
  /** The newest one first, or in another order that `says` fits */ games: T[];
  /** The game that's being carried. Its place stays empty. */ away?: string | undefined;
  /** What lets a game be picked up */ hold?: (game: T) => Partial<ComponentProps<"a">>;
  /** What's under a game */ under?: (game: T) => ReactNode;
  /** The page of a game, if it isn't one of their own */ to?: (game: T) => string;
  /** One line under its title, instead of the usual one */ facts?: (game: T) => string;
  /** What the arrows say */ says?: Says;
  /** How many rows a wide shelf may have */ wideRows?: number;
};

/** The three rows of the grid that one row of eggs takes: the eggs, their words, their buttons */
const PARTS = 3;
const BY_AGE: Says = { newer: "Newer", older: "Older" };

/** Games on a shelf, one page at a time. */
export function Shelf<T extends ShelfGame>(props: ShelfProps<T>) {
  const { name, label, games, away, hold, under, facts, says = BY_AGE, wideRows } = props;
  const { to: pageOf = ({ id }: T) => gameAt(id) } = props;
  const { box, columns, rows, hasPages, isBeside } = useFit(games.length, wideRows);
  const { from, to, turned, isEnd, turn } = usePages(name, games.length, columns * rows);
  const { x, handlers } = useSwipe(turn, isEnd);
  const arrow = (way: Way) => (
    <Arrow way={way} says={says} isEnd={isEnd[way]} onTurn={turn} isTall={isBeside} />
  );
  return (
    <div ref={box} className="[--egg:clamp(84px,12.5svh,190px)]">
      <div className="flex gap-4">
        {hasPages && isBeside && arrow("newer")}
        <motion.div
          style={{ x, gridTemplateColumns: `repeat(${String(columns)}, minmax(0, 1fr))` }}
          className="relative grid min-w-0 flex-1 touch-pan-y touch-pinch-zoom gap-x-4"
          {...handlers}
        >
          {range(rows).map((row) => (
            <RowOfStraw
              key={row}
              row={row}
              words={hasPages || rows > 1 ? games.map((it) => wordsOf(it, facts)) : []}
            />
          ))}
          <ul aria-label={label} className="contents">
            {games.slice(from, to).map((game, i) => (
              <motion.li
                key={game.id}
                // The others close ranks when one of them goes.
                layout={prefersStillness() ? false : "position"}
                layoutDependency={i}
                transition={{ duration: 0.3, ease: "easeOut" }}
                style={
                  {
                    gridColumn: (i % columns) + 1,
                    gridRow: `${String(Math.floor(i / columns) * PARTS + 1)} / span ${String(PARTS)}`,
                    "--way": turned === "newer" ? -1 : 1,
                    "--i": turned === "newer" ? columns - 1 - (i % columns) : i % columns,
                  } as CSSProperties
                }
                className={`grid min-w-0 grid-rows-subgrid justify-items-center ${turned ? "animate-roll-in" : ""}`}
              >
                <ShelfEgg
                  game={game}
                  to={pageOf(game)}
                  facts={facts ? <Line>{facts(game)}</Line> : <Facts game={game} />}
                  isAway={game.id === away}
                  hold={hold?.(game) ?? {}}
                >
                  {under?.(game)}
                </ShelfEgg>
              </motion.li>
            ))}
          </ul>
        </motion.div>
        {hasPages && isBeside && arrow("older")}
      </div>
      {hasPages && (
        <div className="@container mt-3">
          {/* With large text on a phone, the words go below the two arrows. */}
          <div
            className={`flex items-center gap-3 ${isBeside ? "justify-center" : "justify-between @max-[20rem]:grid @max-[20rem]:grid-cols-2"}`}
          >
            {!isBeside && arrow("newer")}
            <p
              role="status"
              className="text-center @max-[20rem]:order-last @max-[20rem]:col-span-2"
            >
              {from + 1 === to ? to : `${String(from + 1)} to ${String(to)}`} of&nbsp;{games.length}
            </p>
            {!isBeside && arrow("older")}
          </div>
        </div>
      )}
    </div>
  );
}

type Words = { id: string; title: string; facts: string };
const wordsOf = <T extends ShelfGame>(game: T, facts: (game: T) => string = factsOf): Words => ({
  id: game.id,
  title: game.title,
  facts: facts(game),
});

/**
 * The straw under one row of eggs. A page with short titles, or with fewer games, is as high as the
 * others: the words of every game stand here too, unseen and on top of each other. They're only in
 * the styles, so nothing reads them out or finds them.
 */
const RowOfStraw = ({ row, words }: { row: number; words: Words[] }) => (
  <>
    <div
      style={{ gridRow: row * PARTS + 1 }}
      className={`pointer-events-none z-10 col-span-full self-end ${row > 0 ? "pt-6" : ""}`}
    >
      <div className="h-[calc(var(--egg)*1.3)]" />
      <div className="-mt-4">
        <Straw />
      </div>
    </div>
    {words.length > 0 && (
      <div
        aria-hidden="true"
        style={{ gridRow: row * PARTS + 2 }}
        className="invisible col-start-1 mt-1.5 grid"
      >
        {words.map(({ id, title, facts }) => (
          <span
            key={id}
            data-title={title}
            data-facts={facts}
            className={`col-start-1 row-start-1 ${WORDS} ${FACTS} before:block before:text-[1.0625rem] before:font-bold before:content-[attr(data-title)] after:content-[attr(data-facts)]`}
          />
        ))}
      </div>
    )}
    {/* The button's place, on a page that has no egg in this row */}
    <div style={{ gridRow: row * PARTS + 3 }} className="col-start-1 h-14" />
  </>
);
