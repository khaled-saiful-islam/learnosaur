import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import { useMe, useRefreshMe } from "../../api/me";
import { newId } from "../../api/newId";
import { Button } from "../../ui/Button";
import { Failed, Waiting } from "../../ui/Moments";
import type { GameContent } from "../games/content";
import { Game } from "../games/Game";
import { saveResult, type Outcome } from "../games/results";
import type { Tries } from "../games/stars";
import type { ChildsGame } from "./childsGames";

/** `listen` is for a child who may not be able to read yet. */
type GameToPlay = Pick<ChildsGame, "id" | "title" | "subject" | "level"> & {
  listen: boolean;
  content: GameContent;
};

type PlayGameProps = {
  id: string;
  onLeave: () => void;
  /** It isn't in their nest, or not any more. */ onGone: () => void;
};

/** A child plays a game. Each time through is a round, and the server counts its stars. */
export function PlayGame({ id, onLeave, onGone }: PlayGameProps) {
  const { child } = useMe();
  const refresh = useRefreshMe();
  const [round, setRound] = useState(newId);
  const [game, setGame] = useState<GameToPlay | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [isGone, setGone] = useState(false);
  const [saved, setSaved] = useState<{ round: string; outcome: Outcome } | null>(null);

  // The screen chooses the round's ID, so asking twice still makes only one.
  const start = useCallback(async () => {
    try {
      const path = `/api/child/games/${encodeURIComponent(id)}/rounds`;
      const answer = await api<GameToPlay>(path, { method: "POST", json: { id: round } });
      return { answer, error: null };
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return { answer: null, error };
    }
  }, [id, round]);

  const begin = useCallback(
    () =>
      start().then(({ answer, error }) => {
        if (answer) setGame((now) => now ?? answer);
        else if (error.status === 404) setGone(true);
        else {
          setProblem(error);
          if (error.isRefusal) void refresh();
        }
      }),
    [start, refresh],
  );

  // Only once, and only while this page is open: they may have gone back before the reply came.
  useEffect(() => {
    if (isGone) onGone();
  }, [isGone, onGone]);

  useEffect(() => {
    void begin();
  }, [begin]);

  async function finish(tries: Tries) {
    if (!child) return;
    const outcome = await saveResult({ childId: child.id, gameId: id, roundId: round, tries });
    setSaved({ round, outcome });
  }

  if (!game && problem)
    return (
      <Failed
        problem={problem.message}
        tryAgain={() => {
          setProblem(null);
          void begin();
        }}
        leave={<Button onClick={onLeave}>Back</Button>}
      />
    );
  if (!game) return <Waiting />;
  const outcome = saved?.round === round ? saved.outcome : null;
  return (
    <Game
      id={id}
      title={game.title}
      content={game.content}
      listen={game.listen}
      egg={{ subject: game.subject, level: game.level }}
      {...(outcome?.how === "saved" && { stars: outcome.stars })}
      note={outcome && noteFor(outcome)}
      onFinish={(tries) => void finish(tries)}
      onAgain={() => {
        setRound(newId());
      }}
      onLeave={onLeave}
    />
  );
}

function noteFor(outcome: Outcome) {
  if (outcome.how === "waiting")
    return outcome.needsPin
      ? "Enter your PIN again to save your stars."
      : "We'll save your stars when the internet is back.";
  if (outcome.how === "saved" && outcome.best_stars > outcome.stars)
    return `Your best is ${String(outcome.best_stars)} stars.`;
  return null;
}
