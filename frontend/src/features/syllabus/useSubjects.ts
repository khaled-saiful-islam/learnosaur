import { useGuarded } from "../../api/useGuarded";
import type { GameType, Subject } from "../games/content";
import { isSubject } from "./address";

/** The kinds of game that a new one can be, for each subject we offer */
type Kinds = Partial<Record<Subject, GameType[]>>;
type Offered = {
  /** In the server's order. Null: we don't know, or not yet. */ subjects: Subject[] | null;
  /** Null: the same */ kinds: Kinds | null;
  isWaiting: boolean;
};

/**
 * The subjects a parent can choose from now, and how games in each of them can be played. Like
 * everything else, it's asked again when they come back to the page, so what they're looking at or
 * have chosen can be gone from it.
 */
export function useSubjects(): Offered {
  const { data, problem } = useGuarded<{ subjects: string[]; kinds: Kinds }>("/api/syllabus");
  const known = data?.subjects.filter(isSubject) ?? [];
  // There's always one. If there's none, the answer is no use, and we go on without it.
  return {
    subjects: known.length > 0 ? known : null,
    kinds: data?.kinds ?? null,
    isWaiting: !data && !problem,
  };
}
