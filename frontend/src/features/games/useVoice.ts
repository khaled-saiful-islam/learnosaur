import { useEffect, useMemo, useState } from "react";
import { createVoice, type VoiceState } from "./voice";

export type Voice = VoiceState & ReturnType<typeof createVoice>;

/**
 * Reads a game aloud. It stops when the next thing is said, when the game closes, and when the
 * phone is locked. The server only speaks what's in the game, and our own phrases in `phrases.ts`.
 */
export function useVoice(gameId: string): Voice {
  const [state, setState] = useState<VoiceState>({ canSpeak: true, speaking: null });
  const voice = useMemo(() => createVoice(gameId, setState), [gameId]);

  useEffect(() => {
    const looked = () => {
      if (document.visibilityState === "hidden") voice.stop();
    };
    document.addEventListener("visibilitychange", looked);
    window.addEventListener("pagehide", voice.stop);
    return () => {
      document.removeEventListener("visibilitychange", looked);
      window.removeEventListener("pagehide", voice.stop);
      voice.stop();
    };
  }, [voice]);

  return useMemo(() => {
    /** Not while nobody is looking: a move can end just after the phone was put away. */
    const say: typeof voice.say = (text) => {
      if (document.visibilityState !== "hidden") voice.say(text);
    };
    return { ...state, ...voice, say };
  }, [state, voice]);
}
