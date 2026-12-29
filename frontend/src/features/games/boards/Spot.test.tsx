import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { LONGEST_SPOT } from "../../../test/longest";
import { fakePhone } from "../../../test/phone";
import { choice, spotted, stones } from "../../../test/play";
import { SAMPLES } from "../../../test/samples";
import { ignoreSecondTaps } from "../../../ui/secondTap";
import type { SpotContent } from "../content";
import { Game } from "../Game";
import { PHRASES } from "../phrases";
import { startWithSound } from "../sounds";
import type { Tries } from "../stars";

const spotting = (year: number) =>
  SAMPLES.find((it) => it.content.type === "spot" && it.year === year)?.content as SpotContent;
const YEAR_1 = spotting(1);
const YEAR_3 = spotting(3);

beforeEach(() => {
  startWithSound();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  startWithSound();
});

type Options = { listen?: boolean; phone?: Parameters<typeof fakePhone>[0] };

async function start(content: SpotContent, { listen = false, phone: how }: Options = {}) {
  const phone = fakePhone(how);
  const onFinish = vi.fn<(tries: Tries) => void>();
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const page = render(
    <Game
      id="g1"
      title="Find the slip"
      content={content}
      listen={listen}
      onFinish={onFinish}
      onLeave={vi.fn()}
    />,
    { wrapper: StrictMode },
  );
  await user.click(choice("Play"));
  return { ...page, phone, onFinish, user };
}
/** An answer comes a moment after its tap, so let React draw it before looking. */
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Long enough to read anything, once the voice is done. React draws between the two steps. */
const read = async () => {
  await pass(100);
  await pass(12_000);
};
type User = Awaited<ReturnType<typeof start>>["user"];
async function tap(user: User, name: string) {
  await user.click(choice(name));
  await pass(0);
}
const finish = () => screen.findByRole("heading", { name: PHRASES.everyFossilIsAwake });
/** How many there are is up to the game: 10 to 24. */
const allRight = ({ items }: SpotContent) => Object.fromEntries(items.map(({ id }) => [id, 1]));
const progress = () => screen.getByRole("img", { name: /done$/ }).getAttribute("aria-label");

test.each([
  ["Year 1", YEAR_1],
  ["Year 3", YEAR_3],
  ["the longest words, and the most stones", LONGEST_SPOT],
])("every mistake can be found, and then the game is over: %s", async (_, content) => {
  const { user, onFinish } = await start(content);
  for (let i = 0; i < content.items.length; i++) {
    const { mistake } = spotted(content);
    await tap(user, mistake);
    await read();
  }
  expect(await finish()).toHaveFocus();
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(onFinish).toHaveBeenCalledWith(allRight(content));
  expect(screen.queryByRole("list", { name: "Stones" })).toBeNull();
});

test("finding the mistake shows the right line in its place, long enough to read", async () => {
  const { user } = await start(YEAR_3);
  const { item, mistake, fine } = spotted(YEAR_3);
  await tap(user, mistake);
  expect(stones()).toEqual(item.lines.map((line) => (line === mistake ? item.fix : line)));
  expect(screen.getByText(item.fix)).toBeVisible();
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
  await pass(1_500);
  expect(stones()).toContain(item.fix);
  await read();
  expect(stones()).not.toContain(item.fix);
  expect(stones()).not.toEqual(expect.arrayContaining(fine));
});

test.each([
  { long: "the right line", other: "It was big.", fix: "It was a giant footprint, and very long." },
  { long: "another line", other: "It was a very big egg, and it was round.", fix: "It was giant." },
])("all lines have letters of one size, also when $long is long", async ({ other, fix }) => {
  const lines = ["The egg hatched.", "It was gient.", other];
  const items = YEAR_3.items.map((it) => ({ ...it, lines, wrong: 1, fix }));
  const { user } = await start({ ...YEAR_3, items });
  const wall = screen.getByRole("list", { name: "Stones" });
  /** Also of the words that only keep room, and of a stone that's falling */
  const sizes = () =>
    [...wall.querySelectorAll(".text-balance")].map(
      (it) => /text-(lg|xl|\[\S+)/.exec(it.className)?.[1],
    );
  expect(sizes()).toHaveLength(6);
  expect(new Set(sizes())).toEqual(new Set(["lg"]));
  await tap(user, lines[1] ?? "");
  expect(within(wall).getByRole("button", { name: fix })).toBeVisible();
  expect(sizes().length).toBeGreaterThan(6);
  expect(new Set(sizes())).toEqual(new Set(["lg"]));
});

test("the right line isn't on the page before the mistake is found", async () => {
  const { container } = await start(YEAR_3);
  expect(container).not.toHaveTextContent(spotted(YEAR_3).item.fix);
});

test("a wrong move says why, marks that stone as fine, and loses nothing", async () => {
  const { user, onFinish } = await start(YEAR_3);
  const { item, mistake, fine } = spotted(YEAR_3);
  const [first = ""] = fine;
  expect(screen.queryByText(PHRASES.noMistakeHere)).toBeNull();
  await tap(user, first);
  expect(screen.getByText(PHRASES.notQuite)).toBeInTheDocument();
  expect(screen.getByText(item.why)).toBeInTheDocument();
  // The reason is about another stone, so this one says that it's fine.
  expect(screen.getAllByText(PHRASES.noMistakeHere)).toHaveLength(1);
  expect(choice(first)).toHaveAccessibleDescription(PHRASES.noMistakeHere);
  expect(stones()).toEqual(item.lines);
  expect(progress()).toBe(`0 of ${String(YEAR_3.items.length)} done`);
  // It has told us already. Tapping it again isn't another mistake.
  await tap(user, first);
  await tap(user, mistake);
  expect(screen.queryByText(item.why)).toBeNull();
  await read();
  expect(screen.queryByText(PHRASES.noMistakeHere)).toBeNull();
  for (let i = 1; i < YEAR_3.items.length; i++) {
    await tap(user, spotted(YEAR_3).mistake);
    await read();
  }
  await finish();
  expect(onFinish.mock.calls[0]?.[0][item.id]).toBe(2);
  expect(Object.values(onFinish.mock.calls[0]?.[0] ?? {}).filter((it) => it !== 1)).toEqual([2]);
});

test("the lines stay in their own order, because they can be steps", async () => {
  const { user } = await start(YEAR_3);
  for (let i = 0; i < YEAR_3.items.length; i++) {
    // `spotted` only finds an item whose lines are in this order.
    await tap(user, spotted(YEAR_3).mistake);
    await read();
  }
  await finish();
});

test("another tap goes on sooner, but a double tap doesn't hide the right line", async () => {
  const { user } = await start(YEAR_3);
  const { item, mistake } = spotted(YEAR_3);
  await user.dblClick(choice(mistake));
  await pass(0);
  expect(stones()).toContain(item.fix);
  await pass(800);
  await tap(user, item.fix);
  await pass(200);
  expect(stones()).not.toContain(item.fix);
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
});

test("it can be played with the keyboard alone, always from the first stone", async () => {
  const { user, onFinish } = await start(YEAR_3);
  await user.tab();
  for (let i = 0; i < YEAR_3.items.length; i++) {
    const { item } = spotted(YEAR_3);
    expect(choice(stones()[0] ?? "")).toHaveFocus();
    for (let down = 0; down < item.wrong; down++) await user.tab();
    await user.keyboard(i % 2 ? "{Enter}" : " ");
    await pass(0);
    expect(choice(item.fix)).toHaveFocus();
    await read();
  }
  expect(await finish()).toHaveFocus();
  expect(onFinish).toHaveBeenCalledWith(allRight(YEAR_3));
});

const hears = (phone: ReturnType<typeof fakePhone>, texts: string[]) =>
  waitFor(() => {
    expect(phone.texts()).toEqual(texts);
  });

test("a listening child hears the stones, then the right line, then the next stones", async () => {
  const { phone, user } = await start(YEAR_1, { listen: true });
  const first = spotted(YEAR_1);
  await hears(phone, [first.item.ask, ...first.item.lines, PHRASES.whichStone]);
  phone.clear();
  await tap(user, first.mistake);
  await hears(phone, [first.item.fix]);
  phone.clear();
  await read();
  const next = spotted(YEAR_1);
  await hears(phone, [next.item.ask, ...next.item.lines]);
  expect(phone.refused).toEqual([]);
});

test("each stone can be heard again and again, and that's never an answer", async () => {
  const { phone, user } = await start(YEAR_1, { listen: true });
  const { item, mistake, fine } = spotted(YEAR_1);
  for (const line of [...item.lines, ...item.lines]) {
    phone.clear();
    await user.click(choice(`Hear "${line}"`));
    await hears(phone, [line]);
  }
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
  expect(progress()).toBe(`0 of ${String(YEAR_1.items.length)} done`);

  const [first = ""] = fine;
  phone.clear();
  await tap(user, first);
  await hears(phone, [PHRASES.notQuite, item.why]);
  phone.clear();
  await user.click(choice(`Hear "${first}"`));
  await hears(phone, [first, PHRASES.noMistakeHere]);
  await tap(user, mistake);
  phone.clear();
  await user.click(choice(`Hear "${item.fix}"`));
  await hears(phone, [item.fix]);
});

test("the next stones wait until the right line has been said", async () => {
  const { phone, user } = await start(YEAR_1, { listen: true, phone: { hold: true } });
  const { item, mistake } = spotted(YEAR_1);
  await tap(user, mistake);
  await hears(phone, [item.ask, item.fix]);
  await pass(4_000);
  expect(stones()).toContain(item.fix);
  act(() => {
    phone.endClip();
  });
  await pass(0);
  await pass(500);
  expect(stones()).not.toContain(item.fix);
});

test("with the sound off, nothing speaks by itself and the game goes on", async () => {
  const { phone, user } = await start(YEAR_1, { listen: true });
  await user.click(choice("Sound"));
  phone.clear();
  await tap(user, spotted(YEAR_1).mistake);
  await read();
  expect(phone.heard).toEqual([]);
  expect(progress()).toBe(`1 of ${String(YEAR_1.items.length)} done`);
  spotted(YEAR_1);
});

test("leaving while the right line shows ends everything", async () => {
  const { user, unmount, onFinish } = await start(YEAR_3);
  await tap(user, spotted(YEAR_3).mistake);
  unmount();
  await read();
  expect(onFinish).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

test("playing again starts with whole stones, in another order", async () => {
  const { user } = await start(YEAR_1);
  const orders: string[] = [];
  for (let round = 0; round < 3; round++) {
    const seen: string[] = [];
    for (let i = 0; i < YEAR_1.items.length; i++) {
      const { item, mistake } = spotted(YEAR_1);
      seen.push(item.id);
      await tap(user, mistake);
      await read();
    }
    orders.push(seen.join());
    await finish();
    await user.click(choice("Play again"));
  }
  expect(new Set(orders).size).toBe(3);
});

test("with movement, a second tap on its way changes nothing", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined }));
  const { user, onFinish } = await start(YEAR_3);
  const { item, mistake, fine } = spotted(YEAR_3);
  await tap(user, fine[0] ?? "");
  await tap(user, mistake);
  await pass(1_500);
  expect(screen.getByText(item.why)).toBeInTheDocument();
  expect(progress()).toBe(`0 of ${String(YEAR_3.items.length)} done`);
  await tap(user, mistake);
  await pass(1_000);
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
  await read();
  for (let i = 1; i < YEAR_3.items.length; i++) {
    await tap(user, spotted(YEAR_3).mistake);
    await read();
  }
  await finish();
  expect(onFinish.mock.calls[0]?.[0][item.id]).toBe(2);
});

test("after a wrong move the next tap counts at once, while it's still flying home", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined }));
  const { user, onFinish } = await start(YEAR_3);
  const { item, mistake, fine } = spotted(YEAR_3);
  for (const line of fine) {
    await tap(user, line);
    await pass(400);
    expect(choice(line)).toHaveAccessibleDescription(PHRASES.noMistakeHere);
  }
  await tap(user, mistake);
  await pass(400);
  expect(stones()).toContain(item.fix);
  await read();
  for (let i = 1; i < YEAR_3.items.length; i++) {
    await tap(user, spotted(YEAR_3).mistake);
    await read();
  }
  await finish();
  expect(onFinish.mock.calls[0]?.[0][item.id]).toBe(fine.length + 1);
});

test("a double tap to go on doesn't try a stone of the next question too", async () => {
  const { user } = await start(YEAR_3);
  onTestFinished(ignoreSecondTaps(document));
  const { item, mistake } = spotted(YEAR_3);
  await tap(user, mistake);
  await pass(800);
  await tap(user, item.fix);
  await pass(150);
  expect(stones()).not.toContain(item.fix);
  // The finger is still there, and by now a stone of the next question is under it.
  const [under = ""] = stones();
  fireEvent.click(choice(under), { detail: 2 });
  await pass(0);
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
});

test("a tap goes on from the last mistake too", async () => {
  const { user } = await start(YEAR_3);
  for (let i = 1; i < YEAR_3.items.length; i++) {
    await tap(user, spotted(YEAR_3).mistake);
    await read();
  }
  const { item, mistake } = spotted(YEAR_3);
  await tap(user, mistake);
  await pass(800);
  await tap(user, item.fix);
  await pass(200);
  expect(screen.getByRole("heading", { name: PHRASES.everyFossilIsAwake })).toBeVisible();
});
