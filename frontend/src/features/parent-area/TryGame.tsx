import { Button } from "../../ui/Button";
import { Failed, Waiting } from "../../ui/Moments";
import { goBack, useStep } from "../../ui/route";
import { Game } from "../games/Game";
import { useGame } from "../games/games";

/** Up to this year, a child hears every word. The server decides it for children. */
const LISTEN_UP_TO_YEAR = 2;

/** The parent plays a game the way their child will (SHARE-1). Nothing is saved. */
export function TryGame() {
  const id = useStep();
  const { data: game, problem, tryAgain } = useGame(id);
  const back = () => {
    goBack(`/game#${id}`);
  };
  if (problem)
    return (
      <Failed
        problem={problem.message}
        tryAgain={tryAgain}
        leave={<Button onClick={back}>Back</Button>}
      />
    );
  if (!game) return <Waiting />;
  return (
    <Game
      id={id}
      title={game.title}
      content={game.content}
      listen={game.year <= LISTEN_UP_TO_YEAR}
      egg={{ subject: game.subject, level: game.level }}
      note="This is your own try, so it isn't counted."
      onFinish={() => undefined}
      onLeave={back}
    />
  );
}
