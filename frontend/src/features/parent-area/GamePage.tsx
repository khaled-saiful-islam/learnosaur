import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { Failed, Waiting } from "../../ui/Moments";
import { goBack, goTo, useStep } from "../../ui/route";
import { useChildren, type FamilyChild } from "../children/useChildren";
import { LEVELS, SUBJECTS, useGame, type OpenGame } from "../games/games";
import { LookThrough } from "../games/LookThrough";
import { Share, ShareNews } from "../games/Share";
import { useShares } from "../games/useShares";
import { ParentSky } from "./ParentSky";

/** One game, for the parent: play it, share it, or read every question and answer (SHARE-1). */
export function GamePage() {
  const id = useStep();
  return <OneGame key={id} id={id} />;
}

const backToNests = () => {
  goBack("/parent");
};

function OneGame({ id }: { id: string }) {
  const game = useGame(id);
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
        leave={<Button onClick={backToNests}>Back to nests</Button>}
      />
    );
  if (!game.data || !family.data) return <Waiting />;
  return <ReadyGame game={game.data} family={family.data} onSaved={game.replace} />;
}

type ReadyGameProps = {
  game: OpenGame;
  family: FamilyChild[];
  onSaved: (game: OpenGame) => void;
};

function ReadyGame({ game, family, onSaved }: ReadyGameProps) {
  const { id, title, subject, level, year, content } = game;
  const sharing = useShares(game, family, onSaved);
  return (
    <main className="flex min-h-dvh flex-col">
      <ParentSky
        title={title}
        tab={title}
        header={
          <>
            <Button onClick={backToNests}>Back to nests</Button>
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
        </Share>
      </ParentSky>
      <Land className="flex-1 pt-3 pb-14">
        <ShareNews game={game} family={family} sharing={sharing} />
        <h2 className="mt-8 text-[clamp(1.625rem,3vw,2.25rem)]">Questions and answers</h2>
        <p className="mt-2">Children don't see this page.</p>
        <LookThrough content={content} />
      </Land>
    </main>
  );
}
