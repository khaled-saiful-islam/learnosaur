import { GameEgg } from "../../ui/art/GameEgg";
import { Stars } from "../../ui/art/Stars";
import { SUBJECTS } from "../games/games";
import { stateOf, type ChildsGame } from "./childsGames";

/** What a child can do with any egg, wherever it stands */
export type EggHandlers = {
  /** The egg the dinosaur is hopping to */ chosen: string | null;
  onChoose: (game: ChildsGame, egg: HTMLElement) => void;
  /** Someone points at an egg, or not any more. */ onPoint: (egg: HTMLElement | null) => void;
};

const eggIn = (button: HTMLElement) => button.querySelector<HTMLElement>("[data-egg]") ?? button;

/** What the button around an egg needs, whether it's large in the nest or small on the path */
export const buttonFor = (game: ChildsGame, { onChoose, onPoint }: EggHandlers) => {
  const result = game.is_new ? "New" : `${String(game.best_stars ?? 0)} of 3 stars`;
  const point = ({ currentTarget }: { currentTarget: HTMLElement }) => {
    onPoint(eggIn(currentTarget));
  };
  const turnAway = () => {
    onPoint(null);
  };
  return {
    type: "button" as const,
    "aria-label": `${game.title}, ${SUBJECTS[game.subject]}. ${result}`,
    onClick: ({ currentTarget }: { currentTarget: HTMLElement }) => {
      onChoose(game, eggIn(currentTarget));
    },
    onPointerEnter: point,
    onPointerLeave: turnAway,
    onFocus: point,
    onBlur: turnAway,
  };
};

/** The egg itself. A new one rocks now and then. */
export const EggOf = ({ game, isChosen }: { game: ChildsGame; isChosen: boolean }) => (
  <span className={`block ${game.is_new || isChosen ? "animate-rock" : ""}`}>
    <span data-egg={game.id} className="block">
      <GameEgg subject={game.subject} level={game.level} state={stateOf(game)} />
    </span>
  </span>
);

export const StarsOf = ({ game }: { game: ChildsGame }) => (
  <span className="valley-stars">
    <Stars count={game.best_stars ?? 0} still />
  </span>
);
