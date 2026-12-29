import { api, ApiError } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { useGuarded } from "../../api/useGuarded";
import { Button } from "../../ui/Button";
import { Failed, Waiting } from "../../ui/Moments";
import { goBack, Redirect, useStep } from "../../ui/route";
import { BANK, bankGameAt } from "../bank/address";
import { gameAt } from "../changing/address";
import { Game } from "../games/Game";
import type { GameToPlay } from "../games/games";

type TryGameProps = {
  /** Where the game comes from: the family's own, or the Games bank */ of?: "games" | "bank";
};
const PAGES = { games: gameAt, bank: bankGameAt };

/** The parent plays a game the way their child will (SHARE-1, BANK-5). Nothing is saved. */
export function TryGame({ of = "games" }: TryGameProps) {
  const id = useStep();
  if (!id) return <Redirect to={of === "bank" ? BANK : "/parent"} />;
  return <Try id={id} of={of} />;
}

function Try({ id, of }: { id: string; of: "games" | "bank" }) {
  const path = `/api/${of}/${encodeURIComponent(id)}/round`;
  const { data: game, problem, tryAgain } = useGuarded<GameToPlay>(path);
  const refresh = useRefreshMe();
  const back = () => {
    goBack(PAGES[of](id));
  };
  /** Each time we ask, it's another round. Without an answer they play the same one again. */
  async function others() {
    try {
      return (await api<GameToPlay>(path)).content;
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.isRefusal) void refresh();
      return null;
    }
  }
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
      listen={game.listen}
      egg={{ subject: game.subject, level: game.level }}
      note="This is your own try, so it isn't counted."
      onFinish={() => undefined}
      onAgain={() => (game.more ? others() : undefined)}
      onLeave={back}
    />
  );
}
