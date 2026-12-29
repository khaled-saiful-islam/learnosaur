import { useState } from "react";
import type { FamilyChild } from "../children/useChildren";
import type { Drop } from "../games/dragging/useEggDrag";
import { changeTo, WAITING, type Place } from "../games/dragging/places";
import type { ParentsGame } from "../games/games";
import { newsOf } from "../games/shelf/newsOf";
import { afterwards, needsWarning, useSharing, type Change } from "../games/useShares";

type Shares = Pick<ParentsGame, "id" | "shared_with">;
/** The last game that came into a nest, so everybody sees it arrive there */
export type Arrival = {
  id: string;
  /** The children who didn't have it before */ into: string[];
  /** Someone carried it. If not, it drops from the sky. */ flew: boolean;
};
const arrivalOf = ({ id, shared_with }: Shares, { put = [] }: Change, flew: boolean): Arrival => ({
  ...{ id, flew },
  into: put.map((child) => child.id).filter((it) => !shared_with.includes(it)),
});
type Options = {
  family: FamilyChild[];
  games: ParentsGame[];
  onSaved: (game: Shares) => void;
};

/** Moving games between the nests and the shelf, by dragging or with the button under an egg. */
export function useMoves({ family, games, onSaved }: Options) {
  const sharing = useSharing<ParentsGame>(family, onSaved);
  const { asking, done, problem, start, goAhead, cancel, startOver } = sharing;
  /** The shelf where it began. That's where someone is looking. */
  const [from, setFrom] = useState<Place>(WAITING);
  /** Where a game is shown while it's on its way: where it was, and then where it's going. */
  const [shownAs, setShownAs] = useState<Shares | null>(null);
  const [arrived, setArrived] = useState<Arrival | null>(null);

  async function move(game: ParentsGame, change: Change, shelf: Place, fly?: Drop["fly"]) {
    setFrom(shelf);
    if (needsWarning(change, game, family)) {
      await fly?.("back");
      await start(game, change);
      return;
    }
    if (fly) setShownAs({ id: game.id, shared_with: game.shared_with });
    const saving = start(game, change);
    await fly?.("there");
    setArrived(arrivalOf(game, change, fly !== undefined));
    setShownAs({ id: game.id, shared_with: afterwards(change, game) });
    await saving;
    // If it wasn't saved, it's back where it was.
    setShownAs(null);
  }

  const news = newsOf(sharing);

  return {
    games: shownAs
      ? games.map((game) => (game.id === shownAs.id ? { ...game, ...shownAs } : game))
      : games,
    arrived,
    asking,
    problem,
    /** What this shelf has to say */
    newsFor: (shelf: Place) => (shelf === from ? news : null),
    move: (game: ParentsGame, change: Change, shelf: Place) => void move(game, change, shelf),
    drop: ({ game, from: shelf, place, fly }: Drop) =>
      void move(game, changeTo(place, game, family), shelf, fly),
    undo: () => {
      const game = games.find(({ id }) => id === done?.id);
      if (!done || !game) return;
      setArrived(arrivalOf(game, done.undo, false));
      void start(game, done.undo, { isAgreed: true });
    },
    goAhead: () => {
      setArrived(asking && arrivalOf(asking.game, asking.change, false));
      void goAhead();
    },
    cancel,
    /** They've gone on to something else, so a question is old news too. */
    forgetNews: () => {
      cancel();
      startOver();
    },
  };
}
