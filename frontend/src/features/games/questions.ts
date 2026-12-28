import type { GameContent } from "./content";

/** A question as a parent reads it */
export type Read = {
  id: string;
  ask: string;
  /** What the child chooses from */ choices?: string;
  answer: string;
  why: string;
};

const either = new Intl.ListFormat("en-GB", { type: "disjunction" });

/** Every type of game, written as a question with its answer. */
export function questionsIn(content: GameContent): Read[] {
  switch (content.type) {
    case "sort": {
      const labels = new Map(content.groups.map(({ id, label }) => [id, label]));
      return content.items.map(({ id, text, group, why }) => ({
        id,
        ask: text,
        answer: labels.get(group) ?? "",
        why,
      }));
    }
    case "match":
      return content.pairs.map(({ id, left, right, why }) => ({
        id,
        ask: left,
        answer: right,
        why,
      }));
    case "order":
      return content.items.map(({ id, ask, cards, why }) => ({
        id,
        ask,
        answer: cards.join(", "),
        why,
      }));
    case "spot":
      return content.items.map(({ id, ask, lines, wrong, fix, why }) => ({
        id,
        ask,
        choices: lines.join("; "),
        answer: `“${lines[wrong] ?? ""}” is wrong. It should be “${fix}”`,
        why,
      }));
    case "quick":
      return content.items.map(({ id, ask, choices, answer, why }) => ({
        id,
        ask,
        choices: either.format(choices),
        answer: choices[answer] ?? "",
        why,
      }));
  }
}
