import type { ReactNode } from "react";
import { LOOKS } from "../../ui/Button";
import { Link } from "../../ui/route";
import { useMatches } from "../../ui/useMatches";
import { gameAt } from "../changing/address";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import { useKeepsStill, type Carried, type useEggDrag } from "../games/dragging/useEggDrag";
import { LEVELS } from "../games/games";
import { MoveMenu } from "../games/MoveMenu";
import { Shelf } from "../games/Shelf";
import type { Choice } from "../games/shelf/choices";
import { ShelfNote } from "../games/shelf/ShelfNote";
import { DragHint } from "../parent-area/NestShelf";
import { bankGameAt } from "./address";
import type { BankGame } from "./bank";
import { shelvesOf, type ShelfName } from "./shelves";
import type { useTaking } from "./useTaking";

const SAYS = { newer: "Previous", older: "Next" };
/** Room for two rows of eggs below everything else, so a large screen isn't half empty. */
const HIGH = "(min-height: 1100px)";
const LATER: Choice = { key: "later", says: "Keep it for later", who: [], change: { put: [] } };

type Moves = {
  family: FamilyChild[];
  carried: Carried | null;
  hold: ReturnType<typeof useEggDrag>["hold"];
  taking: ReturnType<typeof useTaking>;
  /** The shelf where they last took something */ from: ShelfName;
  onTake: (game: BankGame, into: FamilyChild[], from: ShelfName) => void;
};
type BankShelvesProps = Moves & {
  games: BankGame[];
  child: FamilyChild | undefined;
  year: number;
  /** What they asked for. Each answer keeps its own place on its shelves. */ asked: string;
};

/** What's good for the child now comes first (BANK-4), and then the rest. */
export function BankShelves({ games, child, year, asked, ...moves }: BankShelvesProps) {
  const isHigh = useMatches(HIGH);
  const shelves = shelvesOf(games);
  const [first] = shelves;
  // The shelf where it happened may not be there for another year. Then another one has the news.
  const from = shelves.some(({ which }) => which === moves.from) ? moves.from : first?.which;
  const wideRows = isHigh && shelves.length === 1 ? 2 : 1;
  const name = child?.nickname ?? "";
  return (
    <div className="grid gap-9">
      {shelves.map((shelf) => (
        <BankShelf
          key={shelf.which}
          {...{ ...moves, ...shelf, asked, wideRows }}
          hasNews={shelf.which === from}
          label={
            shelf.which === "good"
              ? `Good for ${name} now`
              : shelf === first
                ? `Year ${String(year)} games`
                : `More for Year ${String(year)}`
          }
          hint={
            shelf === first && (
              <Hint which={shelf.which} goodOnes={shelf.goodOnes} {...{ child, year }} />
            )
          }
        >
          {shelf.which === "good" && (
            <>
              Good for <Nickname>{name}</Nickname> now
            </>
          )}
        </BankShelf>
      ))}
    </div>
  );
}

type HintProps = {
  which: ShelfName;
  goodOnes: number;
  child: FamilyChild | undefined;
  year: number;
};

/** What a parent should know about this shelf, and how it works */
const Hint = ({ which, goodOnes, child, year }: HintProps) => {
  if (!child) return <>Tap an egg to look inside.</>;
  const name = <Nickname>{child.nickname}</Nickname>;
  if (which === "all")
    return (
      <>
        The first {goodOnes === 1 ? "one is" : `${String(goodOnes)} are`} good for {name} now.{" "}
        {/* On a phone one line is enough. The buttons under the eggs say the rest. */}
        <span className="max-sm:hidden">
          <DragHint />
        </span>
      </>
    );
  return (
    <>
      {child.year !== year && (
        <>
          {name} is in Year&nbsp;{child.year}.{" "}
        </>
      )}
      <DragHint />
    </>
  );
};

type BankShelfProps = Moves & {
  which: ShelfName;
  label: string;
  games: BankGame[];
  asked: string;
  wideRows: number;
  hint: ReactNode;
  /** What just happened is said here. */ hasNews: boolean;
  /** The heading, if it isn't just the label */ children: ReactNode;
};

function BankShelf(props: BankShelfProps) {
  const { which, label, games, asked, wideRows, hint, hasNews, children } = props;
  const { family, carried, hold, taking, onTake } = props;
  const keepsStill = useKeepsStill<HTMLElement>();
  const heading = `bank-${which}`;
  return (
    <section ref={keepsStill} aria-labelledby={heading}>
      {/* Beside a long name there may be no room for the hint. Then it goes below. */}
      <div className="items-center gap-x-6 gap-y-3 lg:flex lg:flex-wrap">
        <h2 id={heading} className="max-w-full text-[clamp(1.625rem,3vw,2.25rem)] wrap-anywhere">
          {children || label}
        </h2>
        <div className="lg:flex-[1_1_20rem]">
          <ShelfNote
            hint={hint}
            // Not before the egg has landed
            news={carried || !hasNews ? null : taking.news}
            onUndo={taking.undo}
            onRead={taking.forgetNews}
          />
        </div>
      </div>
      <div className="mt-3">
        <Shelf
          name={`${which} ${asked}`}
          label={label}
          games={games}
          says={SAYS}
          wideRows={wideRows}
          to={({ id, yours }) => (yours ? gameAt(yours) : bankGameAt(id))}
          facts={({ topic, level }) => `${topic}, ${LEVELS[level]}`}
          away={carried?.game.id}
          // Whoever has it already moves their own, at home.
          hold={(game) => (family.length > 0 && !game.yours ? hold(game, { shelf: which }) : {})}
          under={(game) =>
            game.yours ? (
              <YouHaveIt game={game} own={game.yours} />
            ) : (
              <MoveMenu
                game={game}
                family={family}
                more={[LATER]}
                onOpen={taking.forgetNews}
                onChoose={({ put = [] }) => {
                  onTake(game, put, which);
                }}
              />
            )
          }
        />
      </div>
    </section>
  );
}

const YouHaveIt = ({ game, own }: { game: BankGame; own: string }) => (
  <Link
    to={gameAt(own)}
    aria-label={`You have this one: ${game.title}`}
    className={`${LOOKS.quiet} mt-2 border-mint! bg-mint px-3! text-center text-balance text-[0.9375rem] text-ink`}
  >
    You have this one
  </Link>
);
