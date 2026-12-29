import type { ReactNode } from "react";
import { Nest } from "../../ui/art/Nest";
import { SUBJECTS } from "../games/games";
import { whyNext, type ChildsGame } from "./childsGames";
import { buttonFor, EggOf, StarsOf, type EggHandlers } from "./GameOnEgg";

/** The egg in its nest and the sign beside it are one large thing to tap. */
export const NextGame = ({ game, ...handlers }: EggHandlers & { game: ChildsGame }) => (
  <div data-testid="next-game" className="valley-next">
    <button {...buttonFor(game, handlers)} className="group cursor-pointer select-none">
      <span className="valley-nest transition-[rotate] duration-200 group-hover:-rotate-2">
        <Nest>
          <EggOf game={game} isChosen={handlers.chosen === game.id} />
        </Nest>
      </span>
      <Sign>
        <span className="valley-why cut cast relative bg-shell px-4 py-0.5 text-lg font-bold text-ink">
          {whyNext(game)}
        </span>
        <b className="valley-title font-display font-normal wrap-anywhere">{game.title}</b>
        <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xl">
          {SUBJECTS[game.subject]}
          {!game.is_new && <StarsOf game={game} />}
        </span>
        <PlayIt />
      </Sign>
    </button>
  </div>
);

/** Nothing to play yet. The nest is ready for the first egg. */
export const NoGames = () => (
  <div className="valley-next">
    <div className="valley-nest">
      <Nest>
        <span className="valley-empty block" />
      </Nest>
    </div>
    <Sign box="div">
      <p className="valley-title font-display text-balance">
        No games yet. Your parent can make one for you.
      </p>
    </Sign>
  </div>
);

/** A painted board on two posts, planted in the hill. A button may only hold spans. */
const Sign = ({ box: Box = "span", children }: { box?: "span" | "div"; children: ReactNode }) => (
  <Box className="valley-sign on-dark relative block text-shell">
    <span aria-hidden="true" className="valley-posts" />
    <Box className="cut cast valley-board relative bg-plum">{children}</Box>
  </Box>
);

const PlayIt = () => (
  <span className="cut mt-1 flex min-h-16 items-center gap-[12px] bg-yolk px-[clamp(28px,3vw,52px)] py-2 font-display text-[min(1.75rem,9vw)] leading-tight text-ink transition-[background,scale] duration-150 group-hover:bg-sun group-active:scale-97">
    <svg viewBox="0 0 24 24" aria-hidden="true" className="w-[1.1em] shrink-0 fill-ink">
      <path d="M6 3C12 5 18 8 21 12C18 16 12 19 6 21C4 15 4 9 6 3Z" />
    </svg>
    Play
  </span>
);
