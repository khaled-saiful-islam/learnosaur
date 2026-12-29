import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { Failed, Waiting } from "../../ui/Moments";
import { goTo, onMove } from "../../ui/route";
import { useChanges } from "../changing/Changes";
import { useChildren, type FamilyChild } from "../children/useChildren";
import { LEVELS, SUBJECTS, useGame, type OpenGame } from "../games/games";
import { LookThrough } from "../games/LookThrough";
import { Share, ShareNews } from "../games/Share";
import { useShares } from "../games/useShares";
import { bringTo } from "../syllabus/bringTo";
import { BackToNests } from "./BackToNests";
import { GameActions } from "./GameActions";
import { ParentSky } from "./ParentSky";

const QUESTIONS = "questions";

type OneGameProps = {
  id: string;
  /** The question they've just been changing */ at?: string;
  /** It was made a moment ago, and it's for this child. */ madeFor?: string;
  /** Another thing to do with it */ children?: ReactNode;
};

/** Everything a parent can do with one game: play it, share it, or look through it. */
export function OneGame({ id, at, madeFor, children }: OneGameProps) {
  const game = useGame(id);
  useSavedMeanwhile(id, game.reload);
  const family = useChildren();
  const problem = game.problem ?? family.problem;
  if (problem)
    return (
      <Failed
        problem={problem.message}
        tryAgain={() => {
          game.tryAgain();
          family.tryAgain();
        }}
        leave={<BackToNests />}
      />
    );
  if (!game.data || !family.data) return <Waiting />;
  return (
    <ReadyGame
      game={game.data}
      family={family.data}
      onSaved={game.replace}
      at={at}
      madeFor={madeFor}
    >
      {children}
    </ReadyGame>
  );
}

/**
 * A change can still be on its way when they come back to this page. Get the new words when it's
 * saved. They've read that once they leave.
 */
function useSavedMeanwhile(id: string, reload: (how: { quietly: boolean }) => Promise<void>) {
  const { countNews, forgetNews } = useChanges();
  const count = countNews(id);
  const known = useRef(count);
  useEffect(() => {
    if (count > known.current) void reload({ quietly: true });
    known.current = count;
  }, [count, reload]);
  const leave = useEffectEvent(() => {
    forgetNews(id);
  });
  useEffect(
    () =>
      onMove(() => {
        leave();
      }),
    [],
  );
}

type ReadyGameProps = {
  game: OpenGame;
  family: FamilyChild[];
  onSaved: (game: OpenGame) => void;
  at: string | undefined;
  madeFor: string | undefined;
  children: ReactNode;
};

function ReadyGame({ game, family, onSaved, at, madeFor, children }: ReadyGameProps) {
  const { id, title, subject, level, year, goals = [] } = game;
  const sharing = useShares(game, family, onSaved);
  const isNew = madeFor !== undefined;
  return (
    <main className="flex min-h-dvh flex-col">
      <ParentSky
        title={isNew ? `${title} is ready!` : title}
        tab={title}
        header={
          <>
            <BackToNests />
            <Logo />
          </>
        }
      >
        <p className="gutter mt-2 text-center text-lg">
          {SUBJECTS[subject]}, {LEVELS[level]}, for Year {year}
        </p>
        <Share game={game} family={family} sharing={sharing}>
          <Button
            look="main"
            onClick={() => {
              goTo(`/game/play#${id}`);
            }}
          >
            Play it
          </Button>
          {isNew && (
            <Button
              onClick={() => {
                bringTo(QUESTIONS);
              }}
            >
              Look through it
            </Button>
          )}
        </Share>
      </ParentSky>
      <Land className="flex-1 pt-3 pb-14">
        <ShareNews game={game} family={family} sharing={sharing} />
        {goals.length > 0 && (
          <section className="mt-8">
            <h2 className="text-[clamp(1.625rem,3vw,2.25rem)]">What it practises</h2>
            <ul className="mt-3 grid max-w-[62ch] gap-1.5">
              {goals.map(({ code, words }) => (
                <li key={code}>
                  <span className="hyphenate">{words}</span>{" "}
                  <span className="text-[0.9375rem] whitespace-nowrap text-far">{code}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <GameActions game={game} family={family} madeFor={madeFor} />
        <section id={QUESTIONS} className="scroll-mt-4 pt-8">
          <h2 tabIndex={-1} className="text-[clamp(1.625rem,3vw,2.25rem)]">
            Questions and answers
          </h2>
          <p className="mt-2">Children don't see this page.</p>
          <LookThrough game={game} at={at} />
        </section>
        {children}
      </Land>
    </main>
  );
}
