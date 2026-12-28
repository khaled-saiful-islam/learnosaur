import { useCallback, useState } from "react";
import { goBack, usePath, useStep } from "../../ui/route";
import { Dashboard } from "./Dashboard";
import { PlayGame } from "./PlayGame";

const HOME = "/play";
export const PLAYING = "/play/game";

/** The last game this child opened. We only know its name if they opened it from their home. */
export type LastGame = { id: string; title: string | null };

/** Everything a child sees: their games, and the one they're playing. */
export function ChildsPlace() {
  const isPlaying = usePath() === PLAYING;
  const id = useStep();
  const [last, setLast] = useState<LastGame | null>(null);
  const goHome = useCallback(() => {
    goBack(HOME);
  }, []);
  const goHomeWithout = useCallback(() => {
    // Their home says that it's gone.
    setLast((game) => (game?.id === id ? game : { id, title: null }));
    goBack(HOME);
  }, [id]);
  if (isPlaying) return <PlayGame key={id} id={id} onLeave={goHome} onGone={goHomeWithout} />;
  return <Dashboard last={last} onOpen={setLast} />;
}
