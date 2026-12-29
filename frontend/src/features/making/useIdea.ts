import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import type { Suggestion } from "./builds";
import type { MakingWork } from "./draft";

/** Our server takes 15 seconds at most, because AI may have to think twice. */
const THINKING_MS = 25_000;

/**
 * Asks for an idea (MAKE-3). The page stays free meanwhile: whoever changes something, leaves or
 * makes their game isn't waiting for it any more, so it's dropped and never overwrites anything.
 */
export function useIdea({ draft, areGoalsOurs, suggest }: MakingWork) {
  const refresh = useRefreshMe();
  /** The one we're waiting for. Any other that still comes is too late. */
  const waiting = useRef<AbortController | null>(null);
  const [thinking, setThinking] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const { year, subject, level, goals, prompt } = draft;

  const stop = useCallback(() => {
    waiting.current?.abort();
    waiting.current = null;
    setThinking(false);
  }, []);
  // How it's played isn't here: an idea is good for each kind of game.
  const about = JSON.stringify([year, subject, level, goals, prompt]);
  useEffect(() => stop, [about, stop]);

  /** `picked` are the goals that this page shows. */
  async function ask(picked: string[]) {
    if (waiting.current) return;
    const mine = new AbortController();
    waiting.current = mine;
    setThinking(true);
    setProblem(null);
    try {
      const found = await api<Suggestion>("/api/prompts", {
        method: "POST",
        // The goal of the idea before was our choice, so this one can be about another.
        json: { year, subject, level, goals: areGoalsOurs ? [] : picked },
        patience: THINKING_MS,
        stop: mine,
      });
      if (waiting.current === mine) suggest({ prompt: found.prompt, goals: found.goals });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (waiting.current !== mine) return;
      setProblem(error);
      if (error.isRefusal) void refresh();
    } finally {
      if (waiting.current === mine) stop();
    }
  }

  const forget = () => {
    setProblem(null);
  };
  return { thinking, problem, ask, stop, forget };
}
