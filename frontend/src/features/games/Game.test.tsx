import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, type ComponentProps } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { pass } from "../../test/clock";
import { waiting } from "../../test/changing";
import { fakePhone } from "../../test/phone";
import { asked, nest, question, sortRight } from "../../test/play";
import { SAMPLES } from "../../test/samples";
import type { SortContent } from "./content";
import { Game } from "./Game";
import { PHRASES } from "./phrases";
import { startWithSound } from "./sounds";
import type { Tries } from "./stars";

const sorting = (year: number) => {
  const sample = SAMPLES.find((it) => it.content.type === "sort" && it.year === year);
  return sample?.content as SortContent;
};
const YEAR_1 = sorting(1);
const YEAR_3 = sorting(3);
/** How many eggs there are. The samples may get more of them. */
const ALL = YEAR_3.items.length;

beforeEach(startWithSound);
afterEach(startWithSound);

type Props = Partial<ComponentProps<typeof Game>>;
type Options = { phone?: Parameters<typeof fakePhone>[0] };

function open(props: Props = {}, { phone: how }: Options = {}) {
  const phone = fakePhone(how);
  const onFinish = vi.fn<(tries: Tries) => void>();
  const onLeave = vi.fn();
  const all = {
    id: "g1",
    title: "Rounding nests",
    content: YEAR_3,
    listen: false,
    onFinish,
    onLeave,
    ...props,
  };
  const page = render(<Game {...all} />, { wrapper: StrictMode });
  const show = (more: Props) => {
    page.rerender(<Game {...all} {...more} />);
  };
  return { ...page, show, phone, onFinish, onLeave, user: userEvent.setup() };
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const progress = () => screen.getByRole("img", { name: /done$/ }).getAttribute("aria-label");

async function start(props?: Props, options?: Options) {
  const game = open(props, options);
  await game.user.click(button("Play"));
  return game;
}

test("it waits for a tap, and says what the game is called", () => {
  const { phone } = open();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Rounding nests");
  expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  expect(phone.heard).toEqual([]);
  expect(phone.refused).toEqual([]);
});

test.each([YEAR_1, YEAR_3])(
  "every egg can be brought home, and then the game is over",
  async (content) => {
    const { user, onFinish } = await start({ content });
    await sortRight(user, content);
    expect(await screen.findByRole("heading", { name: PHRASES.everyEggIsHome })).toHaveFocus();
    expect(onFinish).toHaveBeenCalledTimes(1);
    const all = Object.fromEntries(content.items.map(({ id }) => [id, 1]));
    expect(onFinish).toHaveBeenCalledWith(all);
    expect(screen.getByRole("img", { name: "3 of 3 stars" })).toBeInTheDocument();
  },
);

test("a wrong move says why, loses nothing, and the same egg can be tried again", async () => {
  const { user } = await start();
  const { item, right, wrong } = asked(YEAR_3);
  expect(progress()).toBe(`0 of ${String(ALL)} done`);
  await user.click(nest(wrong));
  expect(screen.getByText(PHRASES.notQuite)).toBeInTheDocument();
  expect(screen.getByText(item.why)).toBeInTheDocument();
  expect(question()).toBe(item.text);
  expect(progress()).toBe(`0 of ${String(ALL)} done`);
  await user.click(nest(right));
  expect(screen.queryByText(item.why)).toBeNull();
  expect(question()).not.toBe(item.text);
  expect(progress()).toBe(`1 of ${String(ALL)} done`);
});

test("the result says how many tries each item took", async () => {
  const { user, onFinish } = await start();
  const slow = asked(YEAR_3);
  await user.click(nest(slow.wrong));
  // Sooner, it would be the second half of a double tap.
  await pass(510);
  await user.click(nest(slow.wrong));
  await user.click(nest(slow.right));
  await sortRight(user, YEAR_3);
  await waitFor(() => {
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
  const tries = onFinish.mock.calls[0]?.[0] ?? {};
  expect(Object.keys(tries).toSorted()).toEqual(YEAR_3.items.map(({ id }) => id).toSorted());
  expect(tries[slow.item.id]).toBe(3);
  expect(Object.values(tries).filter((count) => count !== 1)).toEqual([3]);
  expect(
    await screen.findByText(`${String(ALL - 1)} of ${String(ALL)} right first time`),
  ).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "2 of 3 stars" })).toBeInTheDocument();
});

test("the items come in another order each time", async () => {
  const seen: string[][] = [];
  const { user } = await start();
  for (let round = 0; round < 3; round++) {
    const order: string[] = [];
    while (screen.queryByRole("heading", { level: 2, name: PHRASES.everyEggIsHome }) === null) {
      order.push(question());
      await sortRight(user, YEAR_3, 1);
      if (order.length === YEAR_3.items.length)
        await screen.findByRole("heading", { name: PHRASES.everyEggIsHome });
    }
    expect(new Set(order).size).toBe(ALL);
    seen.push(order);
    await user.click(button("Play again"));
  }
  expect(new Set(seen.map((order) => order.join())).size).toBe(3);
});

test("playing again starts from nothing, and gives a new result", async () => {
  const onAgain = vi.fn();
  const { user, onFinish } = await start({ onAgain });
  await user.click(nest(asked(YEAR_3).wrong));
  await sortRight(user, YEAR_3);
  await user.click(await screen.findByRole("button", { name: "Play again" }));
  expect(onAgain).toHaveBeenCalledTimes(1);
  expect(progress()).toBe(`0 of ${String(ALL)} done`);
  expect(question()).toBeTruthy();
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
  await sortRight(user, YEAR_3);
  await screen.findByRole("img", { name: "3 of 3 stars" });
  expect(onFinish).toHaveBeenCalledTimes(2);
  expect(Object.values(onFinish.mock.calls[1]?.[0] ?? {})).toEqual(Array(ALL).fill(1));
});

/** Two rounds of a longer game: each has some of its eggs, and all the nests. */
const eggs = (from: number, to: number): SortContent => ({
  ...YEAR_3,
  items: YEAR_3.items.filter((_, i) => i % 6 >= from && i % 6 < to),
});
const [SOME, OTHERS] = [eggs(0, 2), eggs(2, 4)];
const isAsleep = () => button("Play again").getAttribute("aria-disabled") === "true";

test("a longer game has other questions the next time, once they're here", async () => {
  const next = waiting<SortContent | null>();
  const onAgain = vi.fn(next.reply);
  const { user, onFinish } = await start({ content: SOME, onAgain });
  await sortRight(user, SOME);
  await screen.findByRole("button", { name: "Play again" });
  expect(isAsleep()).toBe(false);
  await user.click(button("Play again"));
  expect(isAsleep()).toBe(true);
  await user.click(button("Play again"));
  expect(onAgain).toHaveBeenCalledTimes(1);
  await next.answer(OTHERS);
  expect(OTHERS.items.map(({ text }) => text)).toContain(question());
  expect(progress()).toBe(`0 of ${String(OTHERS.items.length)} done`);
  await sortRight(user, OTHERS);
  await screen.findByRole("img", { name: "3 of 3 stars" });
  const tries = onFinish.mock.calls[1]?.[0] ?? {};
  expect(Object.keys(tries).toSorted()).toEqual(OTHERS.items.map(({ id }) => id).toSorted());
});

test.each(["never come", "aren't there"])(
  "if other questions %s, it's the same ones again",
  async (what) => {
    const next = waiting<SortContent | null>();
    const { user } = await start({ content: SOME, onAgain: next.reply });
    await sortRight(user, SOME);
    await user.click(await screen.findByRole("button", { name: "Play again" }));
    if (what === "never come") await pass(3_100);
    else await next.answer(null);
    expect(progress()).toBe(`0 of ${String(SOME.items.length)} done`);
    expect(SOME.items.map(({ text }) => text)).toContain(question());
    // If they come after all, that's too late.
    await next.answer(OTHERS);
    expect(SOME.items.map(({ text }) => text)).toContain(question());
  },
);

test("who leaves while other questions are on their way isn't called back", async () => {
  const next = waiting<SortContent | null>();
  const { user, phone, unmount } = await start({ content: SOME, onAgain: next.reply });
  await sortRight(user, SOME);
  await user.click(await screen.findByRole("button", { name: "Play again" }));
  unmount();
  const before = phone.heard.length;
  await next.answer(OTHERS);
  expect(phone.heard).toHaveLength(before);
});

test("the server's stars are the ones that count, when they come", async () => {
  const { user, show } = await start();
  await sortRight(user, YEAR_3);
  await screen.findByRole("img", { name: "3 of 3 stars" });
  show({ stars: 2, note: "We'll save your stars when the internet is back." });
  expect(screen.getByRole("img", { name: "2 of 3 stars" })).toBeInTheDocument();
  expect(screen.getByText("We'll save your stars when the internet is back.")).toBeInTheDocument();
});

test("a double tap on a nest is one answer, and never one for the next egg", async () => {
  const { user } = await start();
  await user.dblClick(nest(asked(YEAR_3).right));
  expect(progress()).toBe(`1 of ${String(ALL)} done`);
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
});

test("leaving asks first, but only if something would be lost", async () => {
  const { user, onLeave } = await start();
  await user.click(nest(asked(YEAR_3).wrong));
  await user.click(button("Back"));
  const ask = screen.getByRole("alertdialog", { name: PHRASES.wantToStop });
  expect(within(ask).queryByRole("button", { name: /^Hear/ })).toBeNull();
  expect(onLeave).not.toHaveBeenCalled();
  expect(within(ask).getByRole("button", { name: "Keep playing" })).toHaveFocus();
  await user.click(within(ask).getByRole("button", { name: "Keep playing" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(button("Back")).toHaveFocus();

  await user.click(button("Back"));
  await user.click(document.body);
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("alertdialog")).toBeNull();
  await user.click(button("Back"));
  await user.click(button("Yes, stop"));
  expect(onLeave).toHaveBeenCalledTimes(1);
});

test.each(["before the start", "before the first move", "after the finish"])(
  "leaving doesn't ask %s",
  async (moment) => {
    const { user, onLeave } = open();
    if (moment !== "before the start") await user.click(button("Play"));
    if (moment === "after the finish") {
      await sortRight(user, YEAR_3);
      await screen.findByRole("button", { name: "Play again" });
      await user.click(button("Done"));
    } else await user.click(button("Back"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onLeave).toHaveBeenCalledTimes(1);
  },
);

test("moves make sounds, and the switch stops them", async () => {
  const { user, phone } = await start();
  await user.click(nest(asked(YEAR_3).right));
  expect(phone.notes.length).toBeGreaterThan(0);
  expect(button("Sound")).toHaveAttribute("aria-pressed", "true");
  await user.click(button("Sound"));
  expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
  phone.notes.length = 0;
  await user.click(nest(asked(YEAR_3).wrong));
  await user.click(nest(asked(YEAR_3).right));
  expect(phone.notes).toEqual([]);
});

test("nothing is read aloud unless the game is for listening", async () => {
  const { user, phone } = await start();
  await user.click(nest(asked(YEAR_3).wrong));
  expect(phone.heard).toEqual([]);
  expect(screen.queryByRole("button", { name: /^Hear/ })).toBeNull();
});

test("something new in the finish comes from whoever opened the game", async () => {
  const { user } = await start({ after: <button>Put in Aina's nest</button> });
  expect(screen.queryByRole("button", { name: "Put in Aina's nest" })).toBeNull();
  await sortRight(user, YEAR_3);
  expect(await screen.findByRole("button", { name: "Put in Aina's nest" })).toBeVisible();
});

test("another game starts from its own beginning", async () => {
  const { user, show } = await start();
  await user.click(nest(asked(YEAR_3).right));
  show({ id: "g2", title: "Little nest, big nest", content: YEAR_1 });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Little nest, big nest");
  await user.click(button("Play"));
  expect(progress()).toBe(`0 of ${String(YEAR_1.items.length)} done`);
});

// The page may ask for its game again when someone comes back to it. It's still the same game.
test("the same game arriving again changes nothing", async () => {
  const { user, show } = await start();
  await user.click(nest(asked(YEAR_3).right));
  const before = question();
  show({ content: structuredClone(YEAR_3) });
  expect(question()).toBe(before);
  expect(progress()).toBe(`1 of ${String(ALL)} done`);
});

test("after leaving, nothing goes on", async () => {
  const { user, onFinish, onLeave, unmount } = await start();
  await sortRight(user, YEAR_3, ALL - 1);
  await user.click(nest(asked(YEAR_3).right));
  unmount();
  await pass(50);
  // The result is safe: the last egg was home.
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(onLeave).not.toHaveBeenCalled();
});

test("when children listen, the note at the end is read too, even if it comes late", async () => {
  const { user, phone, show } = await start({ content: YEAR_1, listen: true });
  const heard = () => phone.heard.map(({ text }) => text);
  await sortRight(user, YEAR_1);
  await screen.findByRole("heading", { name: PHRASES.everyEggIsHome });
  await vi.waitFor(() => {
    expect(heard().at(-1)).toBe(PHRASES.done);
  });
  phone.clear();
  show({ note: PHRASES.enterPinToSave });
  await vi.waitFor(() => {
    expect(heard()).toEqual([PHRASES.enterPinToSave, PHRASES.playAgain, PHRASES.done]);
  });
  phone.clear();
  await user.click(button("Hear it again"));
  await vi.waitFor(() => {
    expect(heard()).toContain(PHRASES.enterPinToSave);
  });
});

test("the paper keeps room for every reason, but nobody can read or hear one too early", async () => {
  const { container } = await start();
  const room = [...container.querySelectorAll("[data-words]")];
  const kept = room.map((it) => it.getAttribute("data-words"));
  for (const { text, why } of YEAR_3.items) {
    expect(kept).toEqual(expect.arrayContaining([text, why]));
    expect(screen.queryByText(why)).toBeNull();
  }
  for (const it of room) expect(it.closest("[aria-hidden=true]")).not.toBeNull();
});
