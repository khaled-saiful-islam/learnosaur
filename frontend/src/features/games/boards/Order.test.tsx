import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { pass } from "../../../test/clock";
import { LONGEST } from "../../../test/longest";
import { fakePhone } from "../../../test/phone";
import { onItsBack, orderRight, plate, plates, question, rowThere } from "../../../test/play";
import { SAMPLES } from "../../../test/samples";
import type { OrderContent } from "../content";
import { Game } from "../Game";
import { PHRASES } from "../phrases";
import { startWithSound } from "../sounds";
import type { Tries } from "../stars";

const ordering = (list: { content: { type: string }; year?: number }[], year?: number) =>
  list.find((it) => it.content.type === "order" && it.year === year)?.content as OrderContent;
const YEAR_1 = ordering(SAMPLES, 1);
const YEAR_3 = ordering(SAMPLES, 3);
/** The longest row there can be */
const FIVE: OrderContent = {
  type: "order",
  items: ["a", "b", "c"].map((id) => ({
    id,
    ask: `Row ${id}`,
    cards: [1, 2, 3, 4, 5].map((n) => `${id}${String(n)}`),
    why: `Why ${id}`,
  })),
};

beforeEach(startWithSound);
afterEach(startWithSound);

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const done = () => screen.getByRole("img", { name: /done$/ }).getAttribute("aria-label");
const isDone = (count: number, { items }: OrderContent) =>
  `${String(count)} of ${String(items.length)} done`;

async function start(content = YEAR_3, listen = false) {
  const phone = fakePhone();
  const user = userEvent.setup();
  const onFinish = vi.fn<(tries: Tries) => void>();
  const page = render(
    <Game
      id="g1"
      title="Steps"
      content={content}
      listen={listen}
      onFinish={onFinish}
      onLeave={vi.fn()}
    />,
    { wrapper: StrictMode },
  );
  await user.click(button("Play"));
  return { ...page, phone, user, onFinish };
}
const triesOf = async (onFinish: ReturnType<typeof vi.fn<(tries: Tries) => void>>) => {
  await waitFor(() => {
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
  return onFinish.mock.calls[0]?.[0] ?? {};
};

test.each([YEAR_1, YEAR_3, FIVE])("putting every row in order ends the game", async (content) => {
  const { user, onFinish } = await start(content);
  await orderRight(user, content);
  expect(await screen.findByRole("heading", { name: PHRASES.platesAreBack })).toHaveFocus();
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(onFinish).toHaveBeenCalledWith(Object.fromEntries(content.items.map(({ id }) => [id, 1])));
});

test("the plates never lie in the right order, and the first one can be anywhere", async () => {
  const first = new Set<number>();
  for (let time = 0; time < 6; time++) {
    const { unmount, user } = await start(FIVE);
    for (const rows of [1, 0]) {
      const { item, next } = rowThere(FIVE);
      expect(plates()).not.toEqual(item.cards);
      first.add(plates().indexOf(next));
      await orderRight(user, FIVE, rows);
    }
    unmount();
  }
  expect(first.size).toBeGreaterThan(1);
});

test("a right plate stays on its back, and isn't a try yet", async () => {
  const { user } = await start();
  const { item, next } = rowThere(YEAR_3);
  await user.click(plate(next));
  expect(onItsBack()).toEqual([next]);
  expect(plates()).toHaveLength(item.cards.length - 1);
  expect(plates()).not.toContain(next);
  expect(done()).toBe(isDone(0, YEAR_3));
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
});

test("a wrong plate doesn't stay, says why, and takes nothing off its back", async () => {
  const { user } = await start();
  await user.click(plate(rowThere(YEAR_3).next));
  const { item, next, wrong } = rowThere(YEAR_3);
  const before = [plates(), onItsBack()];
  await user.click(plate(wrong));
  expect(screen.getByText(PHRASES.notQuite)).toBeInTheDocument();
  expect(screen.getByText(item.why)).toBeInTheDocument();
  expect([plates(), onItsBack()]).toEqual(before);
  await user.click(plate(next));
  expect(screen.queryByText(item.why)).toBeNull();
});

test("one place counts one wrong try at most, however many plates are tried there", async () => {
  const { user, onFinish } = await start(FIVE);
  const { item } = rowThere(FIVE);
  const [first = "", second = "", third = "", fourth = "", fifth = ""] = item.cards;
  // Three wrong ones for the first place, and one for the third
  for (const card of [second, third, fourth]) {
    await user.click(plate(card));
    expect(screen.getByText(item.why)).toBeInTheDocument();
  }
  for (const card of [first, second, fifth, third, fourth, fifth]) await user.click(plate(card));
  expect(done()).toBe(isDone(1, FIVE));
  await orderRight(user, FIVE);
  const tries = await triesOf(onFinish);
  expect(tries[item.id]).toBe(3);
  expect(Object.values(tries).toSorted()).toEqual([1, 1, 3]);
});

test("nobody can need more tries than a row has plates", async () => {
  const { user, onFinish } = await start(FIVE);
  while (screen.queryByRole("list", { name: "Plates" })) {
    const { item, next, placed } = rowThere(FIVE);
    for (const card of item.cards.slice(placed + 1)) await user.click(plate(card));
    await user.click(plate(next));
  }
  expect(Object.values(await triesOf(onFinish))).toEqual([5, 5, 5]);
});

test("a double tap is one tap", async () => {
  const { user } = await start(FIVE);
  const { wrong } = rowThere(FIVE);
  await user.dblClick(plate(wrong));
  await user.dblClick(plate(rowThere(FIVE).next));
  expect(onItsBack()).toHaveLength(1);
});

test("the keyboard always has somewhere to go on", async () => {
  const { user } = await start();
  while (screen.queryByRole("list", { name: "Plates" })) {
    const { next } = rowThere(YEAR_3);
    act(() => {
      plate(next).focus();
    });
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(document.body).not.toHaveFocus();
    });
  }
  expect(await screen.findByRole("heading", { name: PHRASES.platesAreBack })).toHaveFocus();
});

test("the row and its plates are read aloud, and hearing isn't a move", async () => {
  const { user, phone } = await start(YEAR_1, true);
  const hears = (texts: string[]) =>
    waitFor(() => {
      expect(phone.texts()).toEqual(texts);
    });
  const row = () => [question(), ...plates()];
  await hears([...row(), PHRASES.whichPlate]);
  for (let time = 0; time < 2; time++) {
    phone.clear();
    await user.click(button("Hear the question"));
    await hears([...row(), PHRASES.whichPlate]);
    for (const text of plates()) {
      phone.clear();
      await user.click(button(`Hear "${text}"`));
      await hears([text]);
    }
  }
  expect(onItsBack()).toEqual([]);

  const { item, wrong } = rowThere(YEAR_1);
  for (let time = 0; time < 2; time++) {
    phone.clear();
    await pass(510);
    await user.click(plate(wrong));
    await hears([PHRASES.notQuite, item.why]);
  }
  phone.clear();
  await user.click(button("Hear why"));
  // On a small phone the reason hides the question, so that's here too.
  await hears([PHRASES.notQuite, item.why, item.ask]);

  phone.clear();
  await orderRight(user, YEAR_1, 1);
  // The next row: the child knows by now what to do.
  await hears(row());
});

test("a game that isn't for listening has no speakers, and says nothing", async () => {
  const { user, phone } = await start();
  await user.click(plate(rowThere(YEAR_3).next));
  expect(screen.queryByRole("button", { name: /^Hear/ })).toBeNull();
  expect(phone.heard).toEqual([]);
});

test("the longest words are all there, and can be played", async () => {
  const content = ordering(LONGEST);
  const { user } = await start(content);
  expect(plates().toSorted()).toEqual(rowThere(content).item.cards.toSorted());
  await orderRight(user, content);
  expect(await screen.findByRole("heading", { name: PHRASES.platesAreBack })).toBeInTheDocument();
});

test("before Play nothing can be moved", () => {
  fakePhone();
  render(
    <Game
      id="g1"
      title="Steps"
      content={YEAR_3}
      listen={false}
      onFinish={vi.fn()}
      onLeave={vi.fn()}
    />,
  );
  for (const text of plates()) expect(plate(text)).toHaveAttribute("aria-disabled", "true");
});
