import type { ReactNode } from "react";
import type { ApiError } from "../../../api/client";
import { whatHappened, type Done } from "../useShares";
import type { News } from "./ShelfNote";

type Latest = {
  asking: object | null;
  done: Omit<Done, "id"> | null;
  problem: ApiError | null;
};

/**
 * What there is to say about the last game that was moved, at home and in the Games bank. While
 * something is asked, a problem is about the answer. Then it's said beside the question, and not
 * here: old news goes away by itself, and the question must not go with it.
 */
export function newsOf(
  { asking, done, problem }: Latest,
  say = ({ title, change }: Omit<Done, "id">): ReactNode => whatHappened(title, change),
): News | null {
  const about = asking ? null : (done ?? problem);
  return (
    about && {
      about,
      message: done && say(done),
      problem: problem?.message ?? null,
      undo: done && wayBack(done.undo),
    }
  );
}

/** Nothing, if there's nothing to undo */
function wayBack({ put = [], take = [] }: Done["undo"]) {
  if (put.length > 0) return "Put it back";
  return take.length > 0 ? "Take it out again" : null;
}
