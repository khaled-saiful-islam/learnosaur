import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { SortContent } from "../features/games/content";

/** The big words of the question that's on the screen */
export const question = () => screen.getByRole("heading", { level: 2 }).textContent;

export const nest = (label: string) => screen.getByRole("button", { name: label });

/** The item that's being asked about, with its nest and another one */
export function asked({ items, groups }: SortContent) {
  const item = items.find(({ text }) => text === question());
  const right = groups.find(({ id }) => id === item?.group);
  const wrong = groups.find(({ id }) => id !== item?.group);
  if (!item || !right || !wrong) throw new Error(`No such item: ${question()}`);
  return { item, right: right.label, wrong: wrong.label };
}

/** Sort eggs correctly: all that are left, or only some. */
export async function sortRight(user: UserEvent, content: SortContent, count = Infinity) {
  for (let i = 0; i < count && screen.queryByRole("list", { name: "Nests" }); i++) {
    if (!screen.queryByRole("heading", { level: 2 })) return;
    if (!content.items.some(({ text }) => text === question())) return;
    await user.click(nest(asked(content).right));
  }
}
