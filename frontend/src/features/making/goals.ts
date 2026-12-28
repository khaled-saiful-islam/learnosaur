import { petalsFor } from "../progress/progress";
import type { Objective, Syllabus } from "../syllabus/syllabus";

/** One picked goal, with the flower of its topic */
export type PickedGoal = Objective & { kind: number; petals: number };

/** The goals with these codes, in the order they were picked. What a game can't practise is no goal. */
export function findGoals(list: Syllabus | null, codes: string[]): PickedGoal[] {
  const all = (list?.areas ?? [])
    .flatMap(({ topics }) => topics)
    .flatMap(({ objectives }, kind) => {
      const forGames = objectives.filter(({ practice }) => practice === "game");
      const petals = petalsFor(forGames.length);
      return forGames.map((objective) => ({ ...objective, kind, petals }));
    });
  return codes.flatMap((code) => all.find((goal) => goal.code === code) ?? []);
}
