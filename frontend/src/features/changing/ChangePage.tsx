import { useState } from "react";
import { Button } from "../../ui/Button";
import { Failed, Waiting } from "../../ui/Moments";
import { goBack, Redirect, useStep } from "../../ui/route";
import { useGame } from "../games/games";
import { gameAt, readStep } from "./address";
import { ChangeQuestion } from "./ChangeQuestion";
import { useChanges } from "./Changes";
import { questionIn } from "./question";

/** One question of a game, for the parent to change (SHARE-4). The address says which one. */
export function ChangePage() {
  const step = useStep();
  return <OneQuestion key={step} {...readStep(step)} />;
}

type OneQuestionProps = { gameId: string; itemId: string };

function OneQuestion({ gameId, itemId }: OneQuestionProps) {
  const { data: game, problem, tryAgain, replace } = useGame(gameId);
  const { find } = useChanges();
  // It was saved while they were somewhere else. The game's page tells them.
  const [isLate] = useState(find(gameId, itemId)?.state === "saved");
  if (isLate) return <Redirect to={gameAt(gameId, itemId)} />;
  const question = game && questionIn(game.content, itemId);
  if (problem || (game && !question))
    return (
      <Failed
        problem={problem?.message ?? "We can't find that question."}
        tryAgain={tryAgain}
        leave={
          <Button
            onClick={() => {
              goBack(gameAt(gameId));
            }}
          >
            Back to the game
          </Button>
        }
      />
    );
  if (!game || !question) return <Waiting />;
  return <ChangeQuestion game={game} newest={question} onNewest={replace} />;
}
