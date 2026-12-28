import { useEffect, useEffectEvent } from "react";
import { useGame } from "./GameContext";

/** After a chime, so they don't talk over each other */
const AFTER_MS = 250;

/** Says something by itself when it's new on the screen. `texts` is asked for at that moment. */
export function useReadAloud(what: string, texts: () => string[], afterMs = AFTER_MS) {
  const { readsItself, calm, voice } = useGame();
  const say = useEffectEvent(() => {
    const now = readsItself ? texts() : [];
    if (now.length > 0) voice.say(now);
  });
  const wait = calm ? 0 : afterMs;
  useEffect(() => {
    const timer = setTimeout(say, wait);
    return () => {
      clearTimeout(timer);
    };
  }, [what, wait]);
}
