import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { LONGEST_QUICK } from "../../../test/longest";
import { fakePhone } from "../../../test/phone";
import { choice, flowers, question, quizzed } from "../../../test/play";
import { SAMPLES } from "../../../test/samples";
import { ignoreSecondTaps } from "../../../ui/secondTap";
import type { QuickContent } from "../content";
import { Game } from "../Game";
import { PHRASES } from "../phrases";
import { startWithSound } from "../sounds";
import type { Tries } from "../stars";

const running = (year: number) =>
  SAMPLES.find((it) => it.content.type === "quick" && it.year === year)?.content as QuickContent;
const YEAR_1 = running(1);
const YEAR_3 = running(3);

beforeEach(() => {
  startWithSound();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  startWithSound();
});

type Options = { listen?: boolean; phone?: Parameters<typeof fakePhone>[0] };

async function start(content: QuickContent, { listen = false, phone: how }: Options = {}) {
  const phone = fakePhone(how);
  const onFinish = vi.fn<(tries: Tries) => void>();
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const page = render(
    <Game
      id="g1"
      title="Meadow sprint"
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
type User = Awaited<ReturnType<typeof start>>["user"];
async function tap(user: User, name: string) {
  await user.click(choice(name));
  await pass(0);
}
const finish = () => screen.findByRole("heading", { name: PHRASES.allTheWayHome });
/** How many there are is up to the game: 10 to 24. */
const allRight = ({ items }: QuickContent) => Object.fromEntries(items.map(({ id }) => [id, 1]));
const progress = () => screen.getByRole("img", { name: /done$/ }).getAttribute("aria-label");
const moving = () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined }));
};

test.each([
  ["Year 1", YEAR_1],
  ["Year 3", YEAR_3],
  ["the longest words, and the most flowers", LONGEST_QUICK],
])("every answer moves it on, and at the end it's home: %s", async (_, content) => {
  const { user, onFinish } = await start(content);
  for (let i = 0; i < content.items.length; i++) {
    expect(progress()).toBe(`${String(i)} of ${String(content.items.length)} done`);
    const { item, right } = quizzed(content);
    expect(flowers().toSorted()).toEqual(item.choices.toSorted());
    await tap(user, right);
  }
  expect(await finish()).toHaveFocus();
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(onFinish).toHaveBeenCalledWith(allRight(content));
  expect(screen.queryByRole("list", { name: "Flowers" })).toBeNull();
});

test("a wrong move says why, loses nothing, and leaves the other flowers", async () => {
  const { user, onFinish } = await start(YEAR_3);
  const { item, right, others } = quizzed(YEAR_3);
  const [first = "", second = ""] = others;
  await tap(user, first);
  expect(screen.getByText(PHRASES.notQuite)).toBeInTheDocument();
  expect(screen.getByText(item.why)).toBeInTheDocument();
  expect(question()).toBe(item.ask);
  expect(progress()).toBe(`0 of ${String(YEAR_3.items.length)} done`);
  expect(choice(first)).toHaveAttribute("aria-disabled", "true");
  expect(choice(second)).toHaveAttribute("aria-disabled", "false");
  // That flower is resting. Tapping it again isn't another mistake.
  await tap(user, first);
  await tap(user, second);
  await tap(user, right);
  expect(screen.queryByText(item.why)).toBeNull();
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
  for (const name of flowers()) expect(choice(name)).toHaveAttribute("aria-disabled", "false");
  for (let i = 1; i < YEAR_3.items.length; i++) await tap(user, quizzed(YEAR_3).right);
  await finish();
  expect(onFinish.mock.calls[0]?.[0][item.id]).toBe(3);
  expect(Object.values(onFinish.mock.calls[0]?.[0] ?? {}).filter((it) => it !== 1)).toEqual([3]);
});

test("there's no clock: taking ten minutes over each answer gives the same stars", async () => {
  const { user, onFinish } = await start(YEAR_1);
  for (let i = 0; i < YEAR_1.items.length; i++) {
    const { right } = quizzed(YEAR_1);
    const before = document.body.innerHTML;
    await pass(10 * 60_000);
    // Nothing counts down, moves on or gives up.
    expect(document.body.innerHTML).toBe(before);
    await tap(user, right);
  }
  await finish();
  expect(onFinish).toHaveBeenCalledWith(allRight(YEAR_1));
  expect(screen.getByRole("img", { name: "3 of 3 stars" })).toBeInTheDocument();
  expect(screen.queryByRole("timer")).toBeNull();
});

test("the flowers of every item stand in a new order each round", async () => {
  const { user } = await start(YEAR_1);
  const last: Record<string, string> = {};
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < YEAR_1.items.length; i++) {
      const { item, right } = quizzed(YEAR_1);
      expect(flowers().join("|"), `${item.ask} in round ${String(round)}`).not.toBe(last[item.id]);
      last[item.id] = flowers().join("|");
      await tap(user, right);
    }
    await finish();
    await user.click(choice("Play again"));
  }
});

test("it can be played with the keyboard alone, always from the first flower", async () => {
  const { user, onFinish } = await start(YEAR_3);
  await user.tab();
  for (let i = 0; i < YEAR_3.items.length; i++) {
    expect(choice(flowers()[0] ?? "")).toHaveFocus();
    const { right } = quizzed(YEAR_3);
    for (let next = 0; next < flowers().indexOf(right); next++) await user.tab();
    await user.keyboard(i % 2 ? "{Enter}" : " ");
    await pass(0);
  }
  expect(await finish()).toHaveFocus();
  expect(onFinish).toHaveBeenCalledWith(allRight(YEAR_3));
});

const hears = (phone: ReturnType<typeof fakePhone>, texts: string[]) =>
  waitFor(() => {
    expect(phone.texts()).toEqual(texts);
  });

test("a listening child hears the question and every flower, again and again", async () => {
  const { phone, user } = await start(YEAR_1, { listen: true });
  const { item, right, others } = quizzed(YEAR_1);
  const whole = [item.say ?? item.ask, ...flowers(), PHRASES.whichFlower];
  await hears(phone, whole);
  for (let time = 0; time < 2; time++) {
    phone.clear();
    await user.click(choice("Hear the question"));
    await hears(phone, whole);
    for (const name of flowers()) {
      phone.clear();
      await user.click(choice(`Hear "${name}"`));
      await hears(phone, [name]);
    }
  }
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
  expect(progress()).toBe(`0 of ${String(YEAR_1.items.length)} done`);
  phone.clear();
  await tap(user, others[0] ?? "");
  await hears(phone, [PHRASES.notQuite, item.why]);
  phone.clear();
  await tap(user, right);
  const next = quizzed(YEAR_1).item;
  await hears(phone, [next.say ?? next.ask, ...flowers()]);
  expect(phone.refused).toEqual([]);
});

test("two taps on their way are one answer", { timeout: 30_000 }, async () => {
  moving();
  const { user, onFinish } = await start(YEAR_3);
  const { item, right, others } = quizzed(YEAR_3);
  await tap(user, others[0] ?? "");
  await tap(user, right);
  await tap(user, others[1] ?? "");
  await pass(1_500);
  expect(question()).toBe(item.ask);
  expect(progress()).toBe(`0 of ${String(YEAR_3.items.length)} done`);
  await user.dblClick(choice(right));
  await pass(2_000);
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
  for (let i = 1; i < YEAR_3.items.length; i++) {
    await tap(user, quizzed(YEAR_3).right);
    await pass(2_000);
  }
  await pass(3_000);
  await finish();
  expect(onFinish.mock.calls[0]?.[0][item.id]).toBe(2);
});

test("a right answer is shown soon after the tap, and the next question soon after that", async () => {
  moving();
  const { user } = await start(YEAR_3);
  const { item, right } = quizzed(YEAR_3);
  await tap(user, right);
  await pass(450);
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
  await pass(900);
  expect(question()).not.toBe(item.ask);
  await tap(user, quizzed(YEAR_3).right);
  await pass(450);
  expect(progress()).toBe(`2 of ${String(YEAR_3.items.length)} done`);
});

test("after a wrong move the next tap counts at once, while it's still on its way back", async () => {
  moving();
  const { user } = await start(YEAR_3);
  const { item, right, others } = quizzed(YEAR_3);
  for (const name of others) {
    await tap(user, name);
    await pass(350);
    expect(choice(name)).toHaveAttribute("aria-disabled", "true");
  }
  await tap(user, right);
  await pass(350);
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
  // The way back that was cut short doesn't let another tap in.
  await tap(user, right);
  await pass(1_000);
  expect(question()).not.toBe(item.ask);
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
});

test("the next flowers can be tapped as soon as they're there", async () => {
  moving();
  const { user } = await start(YEAR_3);
  const { item, right } = quizzed(YEAR_3);
  await tap(user, right);
  for (let ms = 0; question() === item.ask && ms < 2_000; ms += 10) await pass(10);
  await tap(user, quizzed(YEAR_3).right);
  await pass(350);
  expect(progress()).toBe(`2 of ${String(YEAR_3.items.length)} done`);
});

test("with less movement, a double tap doesn't answer the next question too", async () => {
  const { user } = await start(YEAR_3);
  onTestFinished(ignoreSecondTaps(document));
  const { right } = quizzed(YEAR_3);
  const place = flowers().indexOf(right);
  await tap(user, right);
  await pass(150);
  // The finger is still there, and by now a flower of the next question is under it.
  fireEvent.click(choice(flowers()[place] ?? ""), { detail: 2 });
  await pass(0);
  expect(progress()).toBe(`1 of ${String(YEAR_3.items.length)} done`);
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
});

test("leaving in the middle of a jump ends everything", async () => {
  moving();
  const { user, unmount, onFinish } = await start(YEAR_3);
  await tap(user, quizzed(YEAR_3).right);
  unmount();
  await pass(5_000);
  expect(onFinish).not.toHaveBeenCalled();
});
