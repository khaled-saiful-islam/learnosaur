import { useGuarded } from "../../api/useGuarded";
import type { Subject } from "../games/content";

/** One thing to learn, in our words. `together`: a game can't practise it (CURR-8). */
export type Objective = {
  code: string;
  words: string;
  practice: "game" | "together";
  /** The name of its topic, where goals of several stand together. The server doesn't send it. */
  from?: string;
};
export type Topic = { name: string; objectives: Objective[] };
export type Area = { name: string; topics: Topic[] };

/** What a year learns in one subject. Every word of it comes from the server (CURR-3). */
export type Syllabus = {
  curriculum: string;
  edition: string;
  /** For parents: whose words these are */ notice: string;
  subject: Subject;
  year: number;
  areas: Area[];
};

export const useSyllabus = (subject: Subject, year: number) =>
  useGuarded<Syllabus>(`/api/syllabus/${subject}?year=${String(year)}`);
