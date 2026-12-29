import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { Failed, Waiting } from "../../ui/Moments";
import { goTo, onMove } from "../../ui/route";
import { useChanges } from "../changing/Changes";
import { useChildren, type FamilyChild } from "../children/useChildren";
import { A_ROUND_ASKS, LEVELS, SUBJECTS, useGame, type OpenGame } from "../games/games";
import { LookThrough } from "../games/LookThrough";
import { questionsIn } from "../games/questions";
import { Share, ShareNews } from "../games/Share";
import { useShares } from "../games/useShares";
import { WhatItPractises } from "../games/WhatItPractises";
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
  const count = questionsIn(game.content).length;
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
        {game.read_first && (
          <p className="cut mx-auto mt-3 w-fit max-w-[min(46ch,calc(100%-2rem))] bg-shell px-5 py-2.5 text-center text-balance">
            AI made this game. Play it first and read the reasons too. Now and then one is wrong, or
            a second answer fits. Change or delete it before you share.
          </p>
        )}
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
        <WhatItPractises goals={goals} />
        <GameActions game={game} family={family} madeFor={madeFor} />
        <section id={QUESTIONS} className="scroll-mt-4 pt-8">
          <h2 tabIndex={-1} className="text-[clamp(1.625rem,3vw,2.25rem)]">
            Questions and answers
          </h2>
          <p className="mt-2">
            Children don't see this page.
            {count > A_ROUND_ASKS &&
              ` Each time they play, they get ${String(A_ROUND_ASKS)} of these ${String(count)} questions.`}
          </p>
          <LookThrough game={game} at={at} onNewest={onSaved} />
        </section>
        {children}
      </Land>
    </main>
  );
}
