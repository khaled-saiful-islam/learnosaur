import { GameEgg } from "../../ui/art/GameEgg";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { Failed, Waiting } from "../../ui/Moments";
import { goAcross, goBack, goTo, Redirect, useStep } from "../../ui/route";
import { gameAt } from "../changing/address";
import { useChildren, type FamilyChild } from "../children/useChildren";
import { LEVELS, SUBJECTS } from "../games/games";
import { QuestionPaper, QuestionPapers } from "../games/QuestionPaper";
import { questionsIn } from "../games/questions";
import { Share, ShareNews, type Sharing } from "../games/Share";
import { WhatItPractises } from "../games/WhatItPractises";
import { ParentSky } from "../parent-area/ParentSky";
import { BANK, playBankGameAt } from "./address";
import { useBankGame, type OpenBankGame } from "./bank";
import { useTaking } from "./useTaking";

/** One ready-made game: look inside, play it, and take it (BANK-5, BANK-6). */
export function BankGamePage() {
  const id = useStep();
  return id ? <Asked id={id} /> : <Redirect to={BANK} />;
}

function Asked({ id }: { id: string }) {
  const game = useBankGame(id);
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
        leave={<BackToBank />}
      />
    );
  if (!game.data || !family.data) return <Waiting />;
  return <ReadyMade key={id} game={game.data} family={family.data} />;
}

const BackToBank = () => (
  <Button
    onClick={() => {
      goBack(BANK);
    }}
  >
    Back to the Games bank
  </Button>
);

type ReadyMadeProps = { game: OpenBankGame; family: FamilyChild[] };

function ReadyMade({ game, family }: ReadyMadeProps) {
  const { title, subject, level, year, goals, content } = game;
  const taking = useTaking(family);
  const { copy, news } = taking;
  // They took it before, or in another tab. If they take it here, they stay: it drops into the nest.
  const had = copy ? null : game.yours;
  const own = had ?? copy?.id;
  const sharing: Sharing = {
    has: ({ id }) => copy?.shared_with.includes(id) ?? false,
    asking: taking.asking?.change ?? null,
    // While something is asked there's no news, but the page still goes to what went wrong.
    about: news?.about ?? taking.problem,
    message: news?.message ? <>{news.message}</> : null,
    problem: taking.problem,
    start: (change) => {
      if (copy) taking.share(change);
      else void taking.take(game, change.put ?? []);
    },
    goAhead: taking.goAhead,
    cancel: taking.cancel,
  };
  const now = { ...game, shared_with: copy?.shared_with ?? [] };
  const play = (
    <Button
      look="main"
      onClick={() => {
        goTo(playBankGameAt(game.id));
      }}
    >
      Play it
    </Button>
  );
  const openOwn = own && (
    <Button
      onClick={() => {
        // In the place of this page, so Back leads to the shelf they both came from.
        goAcross(gameAt(own));
        window.scrollTo(0, 0);
      }}
    >
      Open your own
    </Button>
  );
  return (
    <main className="flex min-h-dvh flex-col">
      <ParentSky
        title={title}
        tab={title}
        header={
          <>
            <BackToBank />
            {/* On a phone there's no room for both on one line. */}
            <span className="max-sm:hidden">
              <Logo />
            </span>
          </>
        }
      >
        <p className="gutter mt-2 text-center text-lg">
          {SUBJECTS[subject]}, {LEVELS[level]}, for Year {year}
        </p>
        {had ? (
          <div className="mt-5 grid justify-items-center gap-4">
            <div data-egg={game.id} className="w-[calc(clamp(120px,17vw,200px)*var(--big))]">
              <GameEgg {...game} />
            </div>
            <p className="cut bg-mint px-5 py-2.5 font-bold">You have this one</p>
            <div className="flex flex-wrap justify-center gap-3 px-4">
              {openOwn}
              {play}
            </div>
          </div>
        ) : (
          <Share
            game={now}
            family={family}
            sharing={sharing}
            last={
              openOwn ?? (
                <Button
                  onClick={() => {
                    void taking.take(game, []);
                  }}
                >
                  Keep it for later
                </Button>
              )
            }
          >
            {play}
          </Share>
        )}
      </ParentSky>
      <Land className="flex-1 pt-3 pb-14">
        <ShareNews game={now} family={family} sharing={sharing}>
          {news?.undo && (
            <Button className="mx-auto" onClick={taking.undo}>
              {news.undo}
            </Button>
          )}
        </ShareNews>
        <WhatItPractises goals={goals} />
        <section className="pt-8">
          <h2 className="text-[clamp(1.625rem,3vw,2.25rem)]">Questions and answers</h2>
          <p className="mt-2 max-w-[62ch]">
            This is a ready-made game, and we've checked every question. Children don't see this
            page.
          </p>
          <QuestionPapers>
            {questionsIn(content).map((question) => (
              <QuestionPaper key={question.id} question={question} />
            ))}
          </QuestionPapers>
        </section>
      </Land>
    </main>
  );
}
