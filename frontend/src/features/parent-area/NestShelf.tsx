import { Land } from "../../ui/Land";
import { BankSign } from "../bank/BankSign";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import { placeIs, WAITING, type Place } from "../games/dragging/places";
import { useKeepsStill, type Carried, type useEggDrag } from "../games/dragging/useEggDrag";
import type { ParentsGame } from "../games/games";
import { MoveMenu } from "../games/MoveMenu";
import { Shelf } from "../games/Shelf";
import { ShelfNote } from "../games/shelf/ShelfNote";
import type { useMoves } from "./useMoves";

type ShelvesProps = {
  family: FamilyChild[];
  carried: Carried | null;
  hold: ReturnType<typeof useEggDrag>["hold"];
  moves: ReturnType<typeof useMoves>;
  /** The games that stand on it */ games: ParentsGame[];
};

/** Its eggs can be picked up, and each has a button that does the same. Only if there's a nest. */
const shelfOf = ({ family, carried, hold, moves, games }: ShelvesProps, place: Place) => ({
  name: place,
  games,
  away: carried?.game.id,
  ...(family.length > 0 && {
    hold: (game: ParentsGame) => hold(game, { shelf: place }),
    under: (game: ParentsGame) => (
      <MoveMenu
        game={game}
        family={family}
        onOpen={moves.forgetNews}
        onChoose={(change) => {
          moves.move(game, change, place);
        }}
      />
    ),
  }),
});
const noteOf = ({ moves, carried }: ShelvesProps, place: Place) => ({
  // Not before the egg has landed
  news: carried ? null : moves.newsFor(place),
  onUndo: moves.undo,
  onRead: moves.forgetNews,
});

/** The first line is for a mouse, and the second for a finger. */
export const DragHint = ({ isNest = false }: { isNest?: boolean }) => (
  <>
    <span className="pointer-coarse:hidden">
      Drag an egg into {isNest ? "another" : "a"} nest, or tap it to look inside.
    </span>
    <span className="hidden pointer-coarse:inline">
      Hold an egg and drag it into {isNest ? "another" : "a"} nest, or tap it to look inside.
    </span>
  </>
);

/** The games that nobody has yet, and the way to ready-made ones. A game that's dropped here is taken out of every nest. */
export function WaitingShelf(props: ShelvesProps & { childId: string | undefined }) {
  const { family, carried, games, childId } = props;
  const keepsStill = useKeepsStill<HTMLElement>();
  const isTarget = carried?.isHeld && carried.places.includes(WAITING);
  const isOver = isTarget && carried.over === WAITING;
  const note = noteOf(props, WAITING);
  const hint =
    games.length === 0 ? (
      <>Every game is in a nest. Drag one here to take it out.</>
    ) : family.length > 0 ? (
      <DragHint />
    ) : (
      <>Only you can see these. Tap an egg to look inside.</>
    );
  return (
    <Land
      ground="hill"
      className="overflow-x-clip pt-3 pb-[clamp(56px,10vw,100px)] lg:pb-[clamp(48px,6vw,96px)]"
    >
      <section
        ref={keepsStill}
        aria-labelledby="waiting"
        {...placeIs(WAITING)}
        className={`-m-3 rounded-[28px] border-3 border-dashed p-[9px] transition-colors ${isOver ? "border-yolk bg-grass" : isTarget ? "border-shell/60" : "border-transparent"}`}
      >
        <div className="items-center gap-x-6 gap-y-3 lg:flex lg:flex-wrap">
          <h2 id="waiting" className="shrink-0 text-[clamp(1.625rem,3vw,2.25rem)]">
            Waiting for a nest
          </h2>
          <div className="lg:flex-[1_1_14rem]">
            <ShelfNote
              hint={isTarget ? <>Drop it here to take it out of the nest.</> : hint}
              {...note}
            />
          </div>
          {family.length > 0 && (
            // On a wide screen the news needs its place for a moment.
            <div className={`mt-2 max-w-full lg:mt-0 ${note.news ? "lg:hidden" : ""}`}>
              <BankSign childId={childId} isLarge={games.length === 0} />
            </div>
          )}
        </div>
        {games.length > 0 && (
          <div className="mt-3">
            <Shelf label="Waiting for a nest" {...shelfOf(props, WAITING)} />
          </div>
        )}
      </section>
    </Land>
  );
}

/** The games in the nest that's open */
export function NestShelf({ child, ...props }: ShelvesProps & { child: FamilyChild }) {
  const { family, games } = props;
  const keepsStill = useKeepsStill<HTMLElement>();
  return (
    <section ref={keepsStill} aria-labelledby="in-the-nest" className="mt-5">
      <div className="items-center gap-x-6 lg:flex">
        <h3 id="in-the-nest" className="shrink-0 font-display text-2xl leading-tight">
          In <Nickname>{child.nickname}</Nickname>'s nest
        </h3>
        <div className="lg:flex-1">
          <ShelfNote
            hint={
              games.length === 0 ? (
                <>No games in this nest yet. Drag an egg into it, or use the button below an egg.</>
              ) : family.length > 1 ? (
                <DragHint isNest />
              ) : (
                <>Tap an egg to look inside.</>
              )
            }
            {...noteOf(props, child.id)}
          />
        </div>
      </div>
      {games.length > 0 && (
        <div className="mt-3">
          <Shelf label={`In ${child.nickname}'s nest`} {...shelfOf(props, child.id)} />
        </div>
      )}
    </section>
  );
}
