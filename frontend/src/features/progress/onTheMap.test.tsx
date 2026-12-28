import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { AINA, DANISH } from "../../test/family";
import { fakeServer, me } from "../../test/server";
import { madeUp } from "../../test/syllabus";
import type { Mark } from "./marks";

/** The made-up list of a year, as one row of goals */
const goalsOf = (year: number) =>
  madeUp(year).areas.flatMap(({ topics }) => topics.flatMap(({ objectives }) => objectives));
const forGames = (year: number) => goalsOf(year).filter(({ practice }) => practice === "game");
const codeOf = (year: number, i: number) => forGames(year)[i]?.code ?? "";
const TOGETHER = goalsOf(3).filter(({ practice }) => practice === "together");

const mark = (code: string, part: Partial<Mark> = {}): Mark => ({
  code,
  state: "practising",
  right: 14,
  asked: 18,
  plays: 2,
  last_played: "2026-12-28T09:30:00Z",
  ...part,
});
const WELL = { state: "doing_well", right: 17 } as const;
const SOME = [
  mark(codeOf(3, 0), WELL),
  mark(codeOf(3, 1)),
  mark(codeOf(3, 2), { plays: 1, right: 9 }),
];

const progressOf = (childId: string) => `GET /api/children/${childId}/progress?subject=maths`;
type Routes = Parameters<typeof fakeServer>[0];
function open(routes: Routes, address = `/syllabus#${AINA.id}/maths`) {
  window.history.replaceState(null, "", address);
  fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [AINA, DANISH] },
    "GET /api/games": { body: [] },
    "GET /api/builds/left": { body: { left: 7, next_at: "2099-01-01T09:20:00Z" } },
    ...Object.fromEntries(
      [3, 4, 5].map((year) => [
        `GET /api/syllabus/maths?year=${String(year)}`,
        { body: madeUp(year) },
      ]),
    ),
    ...routes,
  });
  render(<App />);
  return userEvent.setup();
}

const lineOf = async (code: string) => {
  const line = (await screen.findByText(code)).closest("li");
  if (!line) throw new Error(`${code} isn't in a list`);
  return line;
};
const sentence = async (words: RegExp) =>
  (await screen.findByText((_, part) => part?.tagName === "P" && words.test(part.textContent)))
    .textContent;

beforeEach(() => {
  sessionStorage.clear();
  Element.prototype.scrollIntoView = () => undefined;
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

test("each goal says in words how it's going, and what that was worked out from", async () => {
  open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await sentence(/Aina is doing well/);
  expect(await lineOf(codeOf(3, 0))).toHaveTextContent(
    "Doing well: 17 of 18 right in the last 2 plays",
  );
  expect(await lineOf(codeOf(3, 1))).toHaveTextContent(
    "Practising: 14 of 18 right in the last 2 plays",
  );
  expect(await lineOf(codeOf(3, 2))).toHaveTextContent("Practising: 9 of 18 right in one play");
  expect(await lineOf(codeOf(3, 3))).toHaveTextContent("Not practised yet");
});

test("what they do together has no state, whatever the server says", async () => {
  const [first] = TOGETHER;
  open({ [progressOf(AINA.id)]: { body: { goals: [...SOME, mark(first?.code ?? "", WELL)] } } });
  await sentence(/Aina is doing well at 1 thing,/);
  for (const { code } of TOGETHER) {
    const line = await lineOf(code);
    expect(line).toHaveTextContent("Do this one together");
    expect(line).not.toHaveTextContent(/doing well|practising|practised/i);
  }
});

test("one sentence says how it's going with this year", async () => {
  // A goal of another year is in the answer too, and doesn't count here.
  open({ [progressOf(AINA.id)]: { body: { goals: [...SOME, mark(codeOf(4, 0), WELL)] } } });
  const left = forGames(3).length - SOME.length;
  expect(await sentence(/Aina is doing well/)).toBe(
    `Aina is doing well at 1 thing, is practising 2, and hasn't practised ${String(left)} yet.`,
  );
});

test("before the first game, the sentence doesn't count what's missing", async () => {
  open({ [progressOf(AINA.id)]: { body: { goals: [] } } });
  expect(await sentence(/hasn't practised/)).toBe("Aina hasn't practised any of this yet.");
});

test("when everything goes well, it says so", async () => {
  const goals = forGames(3).map(({ code }) => mark(code, WELL));
  open({ [progressOf(AINA.id)]: { body: { goals } } });
  expect(await sentence(/Aina is doing well/)).toBe("Aina is doing well at all of this.");
});

test("when everything is being practised, it says that too", async () => {
  const goals = forGames(3).map(({ code }) => mark(code));
  open({ [progressOf(AINA.id)]: { body: { goals } } });
  expect(await sentence(/Aina is practising/)).toBe("Aina is practising all of this.");
});

test("with a few answers, a goal says that it's early", async () => {
  const goals = [mark(codeOf(3, 0), { right: 3, asked: 3, plays: 3 })];
  open({ [progressOf(AINA.id)]: { body: { goals } } });
  expect(await sentence(/Aina is practising/)).toMatch(/^Aina is practising 1 thing, and hasn't/);
  expect(await lineOf(codeOf(3, 0))).toHaveTextContent("Practising: 3 of 3 right so far");
});

test("until we know, nothing says that a goal isn't practised", async () => {
  let answer: (reply: { body: unknown }) => void = () => undefined;
  open({
    [progressOf(AINA.id)]: () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  });
  expect(await lineOf(codeOf(3, 0))).toBeVisible();
  expect(screen.queryByText(/practised yet/)).toBeNull();
  act(() => {
    answer({ body: { goals: SOME } });
  });
  expect((await screen.findAllByText("Not practised yet")).length).toBeGreaterThan(0);
});

test("one child's marks are never shown for the other", async () => {
  open({
    [progressOf(AINA.id)]: { body: { goals: SOME } },
    [progressOf(DANISH.id)]: () => new Promise(() => undefined),
  });
  await sentence(/Aina is doing well/);
  act(() => {
    window.history.pushState(null, "", `/syllabus#${DANISH.id}/maths/3`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(await screen.findByRole("heading", { name: /What Year 3 learns/ })).toBeVisible();
  expect(await lineOf(codeOf(3, 0))).toBeVisible();
  expect(screen.queryByText(/Doing well|Practising/)).toBeNull();
});

const picked = async (code: string) => {
  const words = forGames(3).find((goal) => goal.code === code)?.words ?? "";
  return await screen.findByRole("button", { name: `Take off: ${words}` });
};
const address = () => window.location.pathname + window.location.hash;

test("a goal opens Make a game for this child, with that goal picked", async () => {
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await sentence(/Aina is doing well/);
  const link = within(await lineOf(codeOf(3, 3))).getByRole("link", { name: /^Make a game:/ });
  await user.click(link);
  expect(await picked(codeOf(3, 3))).toBeVisible();
  expect(screen.getByText("1 of 3 picked.")).toBeVisible();
  expect(address()).toBe(`/make#${AINA.id}`);
});

test("Back leads to the same goal on the map again", async () => {
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await sentence(/Aina is doing well/);
  await user.click(within(await lineOf(codeOf(3, 0))).getByRole("link"));
  await picked(codeOf(3, 0));
  act(() => {
    window.history.back();
  });
  expect(await screen.findByRole("heading", { name: /What Aina learns/ })).toBeVisible();
  await waitFor(async () => {
    expect(within(await lineOf(codeOf(3, 0))).getByRole("link")).toHaveFocus();
  });
  // Another year has other goals.
  await user.click(screen.getByRole("link", { name: "Year 4" }));
  expect(address()).toBe(`/syllabus#${AINA.id}/maths/4`);
});

test("Back to nests leads to the nests, not to the map", async () => {
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await sentence(/Aina is doing well/);
  await user.click(within(await lineOf(codeOf(3, 0))).getByRole("link"));
  await picked(codeOf(3, 0));
  await user.click(screen.getByRole("button", { name: "Back to nests" }));
  expect(await screen.findByRole("heading", { name: "What will they play next?" })).toBeVisible();
});

test("a game can be made for a goal also while we don't know how it's going", async () => {
  const user = open({ [progressOf(AINA.id)]: { status: 500, body: {} } });
  await screen.findByText(/We can't show how it's going/);
  await user.click(within(await lineOf(codeOf(3, 1))).getByRole("link"));
  expect(await picked(codeOf(3, 1))).toBeVisible();
});

test("another year shows the marks, but nothing to tap: a game is always for the child's own year", async () => {
  const goals = [mark(codeOf(4, 0), WELL)];
  open({ [progressOf(AINA.id)]: { body: { goals } } }, `/syllabus#${AINA.id}/maths/4`);
  await sentence(/Aina is doing well at 1 thing/);
  expect(screen.getByRole("heading", { name: /What Year 4 learns/ })).toBeVisible();
  const line = await lineOf(codeOf(4, 0));
  expect(line).toHaveTextContent("Doing well");
  expect(within(line).queryByRole("link")).toBeNull();
  expect(screen.queryByText(/to make a game/)).toBeNull();
});

test("what they do together leads to no game", async () => {
  open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await sentence(/Aina is doing well/);
  for (const { code } of TOGETHER)
    expect(within(await lineOf(code)).queryByRole("link")).toBeNull();
});
