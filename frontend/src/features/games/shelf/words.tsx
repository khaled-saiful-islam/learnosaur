import type { ReactNode } from "react";
import { LEVELS, SUBJECTS, type ParentsGame } from "../games";

/** What a shelf has to know about a game */
export type ShelfGame = Pick<ParentsGame, "id" | "title" | "subject" | "level" | "year">;

/** How the words under an egg look. Their height is worked out from the same styles. */
export const WORDS = "text-center leading-snug text-balance wrap-anywhere";
export const FACTS = "text-[0.9375rem]";

type FactsProps = { game: ShelfGame };
const kindOf = ({ subject, level }: ShelfGame) => `${SUBJECTS[subject]}, ${LEVELS[level]}`;

/** What it is, in one line under its title. "Year 3" stays together. */
export const Facts = ({ game }: FactsProps) => (
  <Line>
    {kindOf(game)}, <span className="whitespace-nowrap">Year {game.year}</span>
  </Line>
);
export const Line = ({ children }: { children: ReactNode }) => (
  <span className={`block ${FACTS}`}>{children}</span>
);
/** The same for the styles, where there's only text */
export const factsOf = (game: ShelfGame) => `${kindOf(game)}, Year\u00a0${String(game.year)}`;
