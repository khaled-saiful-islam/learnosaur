import { useEffect, useState } from "react";
import type { QuickContent } from "../../content";
import { inOrder, shuffled } from "../../shuffle";

/** How the choices of each item stood last time. A new round never repeats it. */
const lastTime = new WeakMap<QuickContent["items"][number], string[]>();

/** The items of this round, each with its choices in a new order. */
export function useQuestions(content: QuickContent, order: string[]) {
  const [questions] = useState(() =>
    inOrder(content.items, order).map((item) => ({
      item,
      choices: shuffled(item.choices, lastTime.get(item)),
      right: item.choices[item.answer],
    })),
  );
  useEffect(() => {
    for (const { item, choices } of questions) lastTime.set(item, choices);
  }, [questions]);
  return questions;
}
