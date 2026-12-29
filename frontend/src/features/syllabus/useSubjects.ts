import { useGuarded } from "../../api/useGuarded";
import type { Subject } from "../games/content";
import { isSubject } from "./address";

type Offered = {
  /** In the server's order. Null: we don't know, or not yet. */ subjects: Subject[] | null;
  isWaiting: boolean;
};

/**
 * The subjects a parent can choose from now. Like everything else, it's asked again when they come
 * back to the page, so the subject they're looking at can be gone from it.
 */
export function useSubjects(): Offered {
  const { data, problem } = useGuarded<{ subjects: string[] }>("/api/syllabus");
  const known = data?.subjects.filter(isSubject) ?? [];
  // There's always one. If there's none, the answer is no use, and we go on without it.
  return { subjects: known.length > 0 ? known : null, isWaiting: !data && !problem };
}
