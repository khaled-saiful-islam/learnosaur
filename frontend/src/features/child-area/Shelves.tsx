import { GameEgg } from "../../ui/art/GameEgg";
import { Stars } from "../../ui/art/Stars";
import { Fronds } from "../../ui/art/Frond";
import { Land } from "../../ui/Land";
import { SUBJECTS } from "../games/games";
import type { ChildsGame } from "./childsGames";

const GROUNDS = ["hill", "land", "soil"] as const;
const PERFECT = 3;

/** Two big eggs on the nearest hill, and three on each one after it */
const shelvesOf = (games: ChildsGame[]) => {
  const rest = games.slice(2);
  const rows = Array.from({ length: Math.ceil(rest.length / 3) }, (_, i) =>
    rest.slice(i * 3, i * 3 + 3),
  );
  return [games.slice(0, 2), ...rows];
};

function stateOf({ is_new, best_stars }: ChildsGame) {
  if (is_new) return "whole";
  return best_stars === PERFECT ? "hatched" : "cracked";
}

type ShelvesProps = {
  games: ChildsGame[];
  /** The egg the dinosaur is hopping to */ chosen: string | null;
  onChoose: (game: ChildsGame, egg: HTMLElement) => void;
};

/** A child's games, standing on hills like shelves. */
export const Shelves = ({ games, chosen, onChoose }: ShelvesProps) =>
  shelvesOf(games).map((shelf, i) => (
    <Land
      key={shelf[0]?.id}
      ground={GROUNDS[i % GROUNDS.length] ?? "hill"}
      className="pb-[clamp(56px,8vw,100px)] last:flex-1"
    >
      {i === 0 && (
        <div className="absolute inset-x-[5vw] bottom-0 max-md:hidden">
          <Fronds />
        </div>
      )}
      {/* With large text there's room for fewer beside each other. */}
      <ul className="relative mx-auto flex max-w-[1000px] flex-wrap justify-center gap-x-[clamp(14px,5vw,80px)] gap-y-9">
        {shelf.map((game) => (
          <li key={game.id} className="max-w-[max(200px,10.5vw)] min-w-20 flex-1">
            <Egg
              game={game}
              isBig={i === 0}
              isChosen={chosen === game.id}
              onChoose={(egg) => {
                onChoose(game, egg);
              }}
            />
          </li>
        ))}
      </ul>
    </Land>
  ));

type EggProps = {
  game: ChildsGame;
  isBig: boolean;
  isChosen: boolean;
  onChoose: (egg: HTMLElement) => void;
};

function Egg({ game, isBig, isChosen, onChoose }: EggProps) {
  const { title, subject, level, is_new, best_stars } = game;
  const stars = best_stars ?? 0;
  const result = is_new ? "New" : `${String(stars)} of 3 stars`;
  return (
    <button
      type="button"
      aria-label={`${title}, ${SUBJECTS[subject]}. ${result}`}
      onClick={(event) => {
        onChoose(event.currentTarget);
      }}
      className="group grid w-full cursor-pointer justify-items-center gap-1 text-center text-lg leading-snug outline-offset-4 select-none max-sm:text-[1.0625rem] min-[1800px]:text-2xl"
    >
      <span
        className={`-mt-3.5 w-full transition-[rotate] duration-200 group-hover:-rotate-4 ${isBig ? "max-w-[max(158px,9vw)]" : "max-w-[max(132px,7.5vw)]"}`}
      >
        <span className={`block ${is_new || isChosen ? "animate-rock" : ""}`}>
          <GameEgg subject={subject} level={level} state={stateOf(game)} />
        </span>
      </span>
      <b className="mt-1 max-w-full wrap-anywhere">{title}</b>
      <span>{SUBJECTS[subject]}</span>
      {is_new ? (
        <span className="cut bg-shell px-4 py-0.5 font-bold text-ink">New</span>
      ) : (
        <span className="w-[82px]">
          <Stars count={stars} still />
        </span>
      )}
    </button>
  );
}
