import type { GameContent } from "./content";

type Question = {
  id: string;
  ask: string;
  /** What the child chooses from */ choices?: string;
  answer: string;
  why: string;
};

const either = new Intl.ListFormat("en-GB", { type: "disjunction" });

/** Every type of game, written as a question with its answer. */
function questionsIn(content: GameContent): Question[] {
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

/** For a parent who wants to know what's in a game without playing it (SHARE-1). */
export const LookThrough = ({ content }: { content: GameContent }) => (
  <ol
    aria-label="Questions and answers"
    className="mt-4 grid gap-x-12 md:grid-cols-2 *:wrap-anywhere"
  >
    {questionsIn(content).map(({ id, ask, choices, answer, why }) => (
      <li key={id} className="border-t-2 border-shell/20 py-4">
        <span className="block font-display text-[1.375rem] leading-tight">{ask}</span>
        {choices && <span className="block">{choices}</span>}
        <span className="mt-1 block font-bold text-yolk">Answer: {answer}</span>
        <span className="block">{why}</span>
      </li>
    ))}
  </ol>
);
