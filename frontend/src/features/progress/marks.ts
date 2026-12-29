import { createContext, use, useMemo, useState } from "react";
import { useGuarded } from "../../api/useGuarded";
import type { Subject } from "../games/content";
import type { Marks } from "./progress";

/** How it's going with one goal. The server works it out, and leaves out what's never been played. */
export type Mark = {
  code: string;
  state: "practising" | "doing_well";
  right: number;
  asked: number;
  /** The plays that `right` and `asked` were counted in */ plays: number;
  last_played: string;
};

/** How it's going with every goal, for one child */
export type Progress = {
  /** By code. Null until we know. */ marks: Marks | null;
  /** We asked, and there was no answer. The list of goals works without it. */ isMissing: boolean;
  isTrying: boolean;
  tryAgain: () => void;
  /** They pressed the button for it. */ wasAsked: boolean;
};

/** Null: nobody has said yet which child this is about. */
export const ProgressContext = createContext<Progress | null>(null);
export const useProgressHere = () => use(ProgressContext);
export const useMarks = () => use(ProgressContext)?.marks ?? null;

/** Only the child's own parent gets an answer. The server checks that. */
export function useProgress(childId: string, subject: Subject): Progress {
  const path = `/api/children/${encodeURIComponent(childId)}/progress?subject=${subject}`;
  const { data, problem, reload } = useGuarded<{ goals: Mark[] }>(path);
  const [isTrying, setIsTrying] = useState(false);
  const [wasAsked, setWasAsked] = useState(false);
  // Others only have to look again when there's a new answer.
  const marks = useMemo(() => data && new Map(data.goals.map((mark) => [mark.code, mark])), [data]);
  return {
    marks,
    isMissing: problem !== null,
    isTrying,
    wasAsked,
    // What's on the page stays there until there's an answer.
    tryAgain: () => {
      setWasAsked(true);
      setIsTrying(true);
      void reload().finally(() => {
        setIsTrying(false);
      });
    },
  };
}
