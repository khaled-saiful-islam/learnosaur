import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type {
  MatchContent,
  OrderContent,
  QuickContent,
  SortContent,
  SpotContent,
} from "../features/games/content";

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

/**
 * Sort eggs correctly: all that are left, or only some. With the keys, because a tap on the same
 * nest within half a second is the second half of a double tap.
 */
export async function sortRight(user: UserEvent, content: SortContent, count = Infinity) {
  for (let i = 0; i < count && screen.queryByRole("list", { name: "Nests" }); i++) {
    if (!screen.queryByRole("heading", { level: 2 })) return;
    if (!content.items.some(({ text }) => text === question())) return;
    nest(asked(content).right).focus();
    await user.keyboard("{Enter}");
  }
}

/** Match, and put in order */
const inList = (list: string) => within(screen.getByRole("list", { name: list }));
const wordsIn = (list: string) =>
  inList(list)
    .queryAllByRole("button")
    .filter((it) => !it.getAttribute("aria-label")?.startsWith("Hear"))
    .map((it) => it.textContent);
/** After the last move this list is empty for a moment, and then the finish comes. */
const isLeft = (list: string) =>
  screen.queryByRole("list", { name: list }) !== null && wordsIn(list).length > 0;
type Half = "Top halves" | "Bottom halves";
export const half = (side: Half, text: string) => inList(side).getByRole("button", { name: text });
export const halves = (side: Half) => wordsIn(side);

/** A pair whose two halves are both on the table, and a bottom that doesn't fit its top */
export function pairThere({ pairs }: MatchContent) {
  // The same text can be on another table too, with something else.
  const pair = pairs.find(
    ({ left, right }) =>
      halves("Top halves").includes(left) && halves("Bottom halves").includes(right),
  );
  const wrong = halves("Bottom halves").find((it) => it !== pair?.right);
  if (!pair || !wrong) {
    const there = [...halves("Top halves"), "and", ...halves("Bottom halves")].join(" | ");
    const progress = screen.getByRole("img", { name: / done$/ }).getAttribute("aria-label");
    throw new Error(`There's no pair on the table: ${there}. ${String(progress)}`);
  }
  return { pair, wrong };
}

export async function matchRight(user: UserEvent, content: MatchContent, count = Infinity) {
  for (let i = 0; i < count && isLeft("Top halves"); i++) {
    const { pair } = pairThere(content);
    await user.click(half("Top halves", pair.left));
    await user.click(half("Bottom halves", pair.right));
  }
}

/** The words still lying there, and the ones that are on its back already */
export const plates = () => wordsIn("Plates");
export const onItsBack = () =>
  inList("On its back")
    .queryAllByRole("listitem")
    .map((it) => (it.querySelector("[data-words]") ?? it).textContent);

/** The row that's being asked for, its next card, and one that isn't next */
export function rowThere({ items }: OrderContent) {
  const lying = plates();
  const placed = onItsBack().length;
  const item = items.find(
    ({ ask, cards }) =>
      ask === question() &&
      cards.length === placed + lying.length &&
      lying.every((card) => cards.slice(placed).includes(card)),
  );
  const next = item?.cards[placed];
  const wrong = lying.find((card) => card !== next);
  if (!item || !next) throw new Error("There's no such row");
  return { item, next, wrong: wrong ?? "", placed };
}
export const plate = (text: string) => inList("Plates").getByRole("button", { name: text });

/** Put rows in order: all that are left, or only some. */
export async function orderRight(user: UserEvent, content: OrderContent, rows = Infinity) {
  for (let row = 0; row < rows && isLeft("Plates"); row++) {
    const { item, placed } = rowThere(content);
    for (const card of item.cards.slice(placed)) await user.click(plate(card));
  }
}

/** What a child can choose from, without the buttons that only read something aloud */
const choicesIn = (list: string) =>
  within(screen.getByRole("list", { name: list }))
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label") ?? "")
    .filter((name) => !name.startsWith("Hear "));
export const stones = () => choicesIn("Stones");
export const flowers = () => choicesIn("Flowers");
export const choice = (name: string) => screen.getByRole("button", { name });

/** The item whose stones are on the screen, with its mistake and the lines that are fine */
export function spotted({ items }: SpotContent) {
  const shown = stones().join("|");
  const item = items.find(({ lines }) => lines.join("|") === shown);
  if (!item) throw new Error(`No item has these stones: ${shown}`);
  const mistake = item.lines[item.wrong] ?? "";
  return { item, mistake, fine: item.lines.filter((line) => line !== mistake) };
}

/** The item that's being asked, with its answer and the other choices */
export function quizzed({ items }: QuickContent) {
  const item = items.find(({ ask }) => ask === question());
  if (!item) throw new Error(`No such item: ${question()}`);
  const right = item.choices[item.answer] ?? "";
  return { item, right, others: item.choices.filter((it) => it !== right) };
}
