import type { Subject } from "../games/content";
import { isSubject } from "../syllabus/address";

/** The step where a parent picks what to practise. A build's own ID is the only other step. */
export const GOALS = "goals";

/** The page's own address: for whom, and which step of it. */
export const makeFor = (childId: string, step?: string) =>
  `/make#${step ? `${childId}/${step}` : childId}`;

/** The way there from one goal in the list of what a child learns, with that goal picked */
export const makeWith = (childId: string, subject: Subject, code: string) =>
  `/make#${childId}/${subject}/${code}`;

export type GoalInAddress = { subject: Subject; code: string };

/** What's after the #. People can type anything there. */
export function readAddress(address: string) {
  const [childId = "", step = "", code = ""] = address.split("/");
  if (!isSubject(step)) return { childId, step, goal: null };
  return { childId, step: "", goal: code ? { subject: step, code } : null };
}
