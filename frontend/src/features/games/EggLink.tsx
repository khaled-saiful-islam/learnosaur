import { GameEgg } from "../../ui/art/GameEgg";
import { Link } from "../../ui/route";
import { LEVELS, SUBJECTS, type ParentsGame } from "./games";

/** A game on the parent's home. It leads to the game's own page. */
export const EggLink = ({ game }: { game: ParentsGame }) => (
  <Link
    to={`/game#${game.id}`}
    className="group grid w-full justify-items-center gap-1 text-center leading-snug outline-offset-4"
  >
    <span className="w-[92px] transition-[rotate] duration-200 group-hover:-rotate-6">
      <GameEgg {...game} />
    </span>
    <b className="mt-1 wrap-anywhere">{game.title}</b>{" "}
    <span>
      {SUBJECTS[game.subject]}, {LEVELS[game.level]}
      <span className="block">Year {game.year}</span>
    </span>
  </Link>
);

export const Eggs = ({ games }: { games: ParentsGame[] }) => (
  <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-x-4 gap-y-7">
    {games.map((game) => (
      <li key={game.id}>
        <EggLink game={game} />
      </li>
    ))}
  </ul>
);
