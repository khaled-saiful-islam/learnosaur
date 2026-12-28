import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { LONGEST } from "../../../test/longest";
import { fakePhone } from "../../../test/phone";
import { half, halves, matchRight, pairThere, question } from "../../../test/play";
import { SAMPLES } from "../../../test/samples";
import type { MatchContent } from "../content";
import { Game } from "../Game";
import { PHRASES } from "../phrases";
import { startWithSound } from "../sounds";
import type { Tries } from "../stars";

const matching = (list: { content: { type: string }; year?: number }[], year?: number) =>
  list.find((it) => it.content.type === "match" && it.year === year)?.content as MatchContent;
const YEAR_1 = matching(SAMPLES, 1);
const YEAR_3 = matching(SAMPLES, 3);
const TOPS = "Top halves";
const BOTTOMS = "Bottom halves";

beforeEach(startWithSound);
afterEach(startWithSound);

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const done = () => screen.getByRole("img", { name: /done$/ }).getAttribute("aria-label");
const isDone = (count: number, { pairs }: MatchContent) =>
  `${String(count)} of ${String(pairs.length)} done`;

async function start(content = YEAR_3, listen = false) {
  const phone = fakePhone();
  const user = userEvent.setup();
  const onFinish = vi.fn<(tries: Tries) => void>();
  const page = render(
    <Game
      id="g1"
      title="Twins"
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

test.each([YEAR_1, YEAR_3])("bringing all the halves together ends the game", async (content) => {
  const { user, onFinish } = await start(content);
  expect(question()).toBe(PHRASES.whichTwo);
  expect(halves(TOPS)).toHaveLength(4);
  await matchRight(user, content);
  expect(await screen.findByRole("heading", { name: PHRASES.familyIsHere })).toHaveFocus();
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(onFinish).toHaveBeenCalledWith(Object.fromEntries(content.pairs.map(({ id }) => [id, 1])));
});

test("it doesn't matter which half comes first", async () => {
  const { user } = await start();
  const first = pairThere(YEAR_3).pair;
  await user.click(half(BOTTOMS, first.right));
  expect(half(BOTTOMS, first.right)).toHaveAttribute("aria-pressed", "true");
  await user.click(half(TOPS, first.left));
  expect(done()).toBe(isDone(1, YEAR_3));
  expect(halves(TOPS)).not.toContain(first.left);
});

test("picking another half of the same kind only changes which one is picked", async () => {
  const { user } = await start();
  const [one = "", two = ""] = halves(TOPS);
  await user.click(half(TOPS, one));
  await user.click(half(TOPS, two));
  expect(half(TOPS, one)).toHaveAttribute("aria-pressed", "false");
  expect(half(TOPS, two)).toHaveAttribute("aria-pressed", "true");
  expect(done()).toBe(isDone(0, YEAR_3));
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
});

// The top is what's being asked, so its reason always fits, and an old empty shell has none.
test.each(["top", "bottom"])(
  "a wrong move that starts with the %s explains the top, and loses nothing",
  async (first) => {
    const { user, onFinish } = await start();
    const { pair, wrong } = pairThere(YEAR_3);
    const before = [halves(TOPS), halves(BOTTOMS)];
    const move = [half(TOPS, pair.left), half(BOTTOMS, wrong)];
    for (const it of first === "top" ? move : move.toReversed()) await user.click(it);
    expect(screen.getByText(PHRASES.notQuite)).toBeInTheDocument();
    expect(screen.getByText(pair.why)).toBeInTheDocument();
    expect([halves(TOPS), halves(BOTTOMS)]).toEqual(before);
    for (const text of halves(BOTTOMS))
      expect(half(BOTTOMS, text)).toHaveAttribute("aria-pressed", "false");

    await user.click(half(BOTTOMS, pair.right));
    await user.click(half(TOPS, pair.left));
    expect(screen.queryByText(pair.why)).toBeNull();
    await matchRight(user, YEAR_3);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    const tries = onFinish.mock.calls[0]?.[0] ?? {};
    expect(tries[pair.id]).toBe(2);
    expect(Object.values(tries).filter((count) => count !== 1)).toEqual([2]);
  },
);

test("the last top still has several bottoms to choose from, and only one is right", async () => {
  const { user } = await start();
  await matchRight(user, YEAR_3, YEAR_3.pairs.length - 1);
  expect(halves(TOPS)).toHaveLength(1);
  expect(halves(BOTTOMS)).toHaveLength(4);
  const { pair, wrong } = pairThere(YEAR_3);
  await user.click(half(TOPS, pair.left));
  await user.click(half(BOTTOMS, wrong));
  expect(screen.getByText(pair.why)).toBeInTheDocument();
  await matchRight(user, YEAR_3);
  expect(await screen.findByRole("img", { name: "2 of 3 stars" })).toBeInTheDocument();
});

test("a double tap is one tap", async () => {
  const { user } = await start();
  const { pair, wrong } = pairThere(YEAR_3);
  await user.dblClick(half(TOPS, pair.left));
  expect(half(TOPS, pair.left)).toHaveAttribute("aria-pressed", "true");
  await user.dblClick(half(BOTTOMS, wrong));
  expect(screen.getByText(pair.why)).toBeInTheDocument();
  // The second tap hasn't picked it for the next move.
  expect(half(BOTTOMS, wrong)).toHaveAttribute("aria-pressed", "false");
});

test("the keyboard always has somewhere to go on", async () => {
  const { user } = await start();
  for (let i = 0; i < YEAR_3.pairs.length; i++) {
    const { pair } = pairThere(YEAR_3);
    act(() => {
      half(TOPS, pair.left).focus();
    });
    await user.keyboard("{Enter}");
    act(() => {
      half(BOTTOMS, pair.right).focus();
    });
    await user.keyboard(" ");
    await waitFor(() => {
      expect(document.body).not.toHaveFocus();
    });
  }
  expect(await screen.findByRole("heading", { name: PHRASES.familyIsHere })).toHaveFocus();
});

test("everything can be heard, and hearing isn't a move", async () => {
  const { user, phone } = await start(YEAR_1, true);
  const hears = (texts: string[]) =>
    waitFor(() => {
      expect(phone.texts()).toEqual(texts);
    });
  await hears([PHRASES.whichTwo]);
  for (let time = 0; time < 2; time++) {
    phone.clear();
    await user.click(button("Hear the question"));
    await hears([PHRASES.whichTwo]);
    for (const side of [TOPS, BOTTOMS] as const)
      for (const text of halves(side)) {
        phone.clear();
        await user.click(button(`Hear "${text}"`));
        await hears([text]);
        expect(half(side, text)).toHaveAttribute("aria-pressed", "false");
      }
  }
  const { pair, wrong } = pairThere(YEAR_1);
  phone.clear();
  await user.click(half(TOPS, pair.left));
  await hears([pair.left]);
  phone.clear();
  await user.click(half(BOTTOMS, wrong));
  await hears([PHRASES.notQuite, pair.why]);
  phone.clear();
  await user.click(button("Hear why"));
  await hears([PHRASES.notQuite, pair.why]);
});

test("a sum is read as it's said, not as it's written", async () => {
  const { user, phone } = await start(YEAR_3, true);
  const { pair } = pairThere(YEAR_3);
  expect(pair.say).toBeTruthy();
  phone.clear();
  await user.click(button(`Hear "${pair.left}"`));
  await waitFor(() => {
    expect(phone.texts()).toEqual([pair.say]);
  });
});

test("a game that isn't for listening has no speakers, and says nothing", async () => {
  const { user, phone } = await start();
  await user.click(half(TOPS, halves(TOPS)[0] ?? ""));
  expect(screen.queryByRole("button", { name: /^Hear/ })).toBeNull();
  expect(phone.heard).toEqual([]);
});

test("the longest words are all there, and can be played", async () => {
  const content = matching(LONGEST);
  const { user } = await start(content);
  for (const side of [TOPS, BOTTOMS] as const)
    for (const text of halves(side))
      expect(content.pairs.flatMap(({ left, right }) => [left, right])).toContain(text);
  await matchRight(user, content);
  expect(await screen.findByRole("heading", { name: PHRASES.familyIsHere })).toBeInTheDocument();
});

test("before Play nothing can be moved", () => {
  fakePhone();
  render(
    <Game
      id="g1"
      title="Twins"
      content={YEAR_3}
      listen={false}
      onFinish={vi.fn()}
      onLeave={vi.fn()}
    />,
  );
  for (const side of [TOPS, BOTTOMS] as const)
    for (const text of halves(side))
      expect(half(side, text)).toHaveAttribute("aria-disabled", "true");
});

test("a pair's ID may be a number, like the number of an empty place", async () => {
  const errors = vi.spyOn(console, "error");
  onTestFinished(() => {
    errors.mockRestore();
  });
  // As at the end of a game: only four pairs, so places are empty while others are still there.
  const pairs = YEAR_3.pairs.slice(0, 4).map((pair, i) => ({ ...pair, id: String(i) }));
  const { user } = await start({ ...YEAR_3, pairs });
  await matchRight(user, { ...YEAR_3, pairs });
  await screen.findByRole("heading", { name: PHRASES.familyIsHere });
  expect(errors).not.toHaveBeenCalled();
});

const FRACTIONS: MatchContent = {
  type: "match",
  pairs: [
    ["1/2", "2/4"],
    ["1/4", "2/8"],
    ["1/5", "2/10"],
    ["1/3", "2/6"],
    ["1/2", "5/10"],
    ["1/4", "3/12"],
    ["1/5", "3/15"],
    ["1/3", "3/9"],
  ].map(([left = "", right = ""], n) => ({
    id: `p${String(n)}`,
    left,
    right,
    why: "Look.",
    ...(n < 4 ? {} : { table: 2 }),
  })),
};

test("two halves that would both fit are never there together", async () => {
  const { user, onFinish } = await start(FRACTIONS);
  for (const last of [
    ["2/4", "2/8", "2/10", "2/6"],
    ["5/10", "3/12", "3/15", "3/9"],
  ]) {
    await waitFor(() => {
      expect(halves(TOPS)).toHaveLength(4);
    });
    expect(halves(BOTTOMS).toSorted()).toEqual(last.toSorted());
    for (let count = 0; count < 4; count++) {
      const { left, right } = pairThere(FRACTIONS).pair;
      await user.click(half(TOPS, left));
      await user.click(half(BOTTOMS, right));
    }
  }
  await waitFor(() => {
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
  expect(Object.keys(onFinish.mock.calls[0]?.[0] ?? {})).toHaveLength(8);
});

test("with a keyboard, the first half of the next table gets the focus", async () => {
  const { user } = await start(FRACTIONS);
  for (let count = 0; count < 4; count++) {
    const { left, right } = pairThere(FRACTIONS).pair;
    half(TOPS, left).focus();
    await user.keyboard("{Enter}");
    half(BOTTOMS, right).focus();
    await user.keyboard("{Enter}");
  }
  await waitFor(() => {
    expect(halves(TOPS)).toHaveLength(4);
  });
  expect(document.activeElement).toHaveAttribute("data-half", "top");
});
