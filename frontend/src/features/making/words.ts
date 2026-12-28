import type { GameType, Subject } from "../games/content";

/** What can be made now. Every other subject waits until its goals and its checks are ready. */
export const READY_SUBJECTS: Subject[] = ["maths"];

/** How a game is played, to finish the sentence "…, played by" */
export const WAYS: Record<GameType, string> = {
  sort: "sorting",
  match: "matching",
  order: "putting things in order",
  spot: "spotting the mistake",
  quick: "answering fast",
};
export const ANY_WAY = "whatever fits best";
