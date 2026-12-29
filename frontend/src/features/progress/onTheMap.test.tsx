import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { AINA, DANISH } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { fakeServer, me } from "../../test/server";
import { madeUp } from "../../test/syllabus";
import { goalIn, screenIs, topicButton, topicList, topicsIn } from "../../test/topics";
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

const lineOf = (code: string, user: ReturnType<typeof open>, year = 3) =>
  goalIn(madeUp(year), code, user);
/** How it's going with all of it, once we know. The name is only for who can't see whose page it is. */
const howItGoes = async (words: RegExp) => {
  const isIt = ({ tagName, textContent }: Element) =>
    tagName === "P" && textContent.startsWith("Aina") && words.test(textContent);
  return (await screen.findByText((_, part) => part !== null && isIt(part))).textContent;
};

beforeEach(() => {
  sessionStorage.clear();
  Element.prototype.scrollIntoView = () => undefined;
  screenIs("wide");
});

test("each goal says in words how it's going, and how many were right", async () => {
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await howItGoes(/1 doing well/);
  expect(await lineOf(codeOf(3, 0), user)).toHaveTextContent("Doing well: 17 of 18 right");
  expect(await lineOf(codeOf(3, 1), user)).toHaveTextContent("Practising: 14 of 18 right");
  expect(await lineOf(codeOf(3, 2), user)).toHaveTextContent("Practising: 9 of 18 right");
  expect(await lineOf(codeOf(3, 3), user)).toHaveTextContent("Not practised yet");
});

test("what they do together has no state, whatever the server says", async () => {
  const [first] = TOGETHER;
  const user = open({
    [progressOf(AINA.id)]: { body: { goals: [...SOME, mark(first?.code ?? "", WELL)] } },
  });
  await howItGoes(/1 doing well/);
  for (const { code } of TOGETHER) {
    const line = await lineOf(code, user);
    expect(line).not.toHaveTextContent(/doing well|practising|practised/i);
    expect(within(line).queryByRole("link")).toBeNull();
  }
});

test("one line says how it's going with this year", async () => {
  // A goal of another year is in the answer too, and doesn't count here.
  open({ [progressOf(AINA.id)]: { body: { goals: [...SOME, mark(codeOf(4, 0), WELL)] } } });
  const left = forGames(3).length - SOME.length;
  expect(await howItGoes(/doing well/)).toBe(
    `Aina: 1 doing well, 2 practising, ${String(left)} not practised yet`,
  );
});

test("before the first game, it doesn't count what's missing", async () => {
  open({ [progressOf(AINA.id)]: { body: { goals: [] } } });
  expect(await howItGoes(/hasn't practised/)).toBe("Aina hasn't practised any of this yet.");
});

test("when everything goes well, it says so", async () => {
  const goals = forGames(3).map(({ code }) => mark(code, WELL));
  open({ [progressOf(AINA.id)]: { body: { goals } } });
  expect(await howItGoes(/Aina is doing well/)).toBe("Aina is doing well at all of this.");
});

test("when everything is being practised, it says that too", async () => {
  const goals = forGames(3).map(({ code }) => mark(code));
  open({ [progressOf(AINA.id)]: { body: { goals } } });
  expect(await howItGoes(/Aina is practising/)).toBe("Aina is practising all of this.");
});

test("with a few answers, a goal says that it's early", async () => {
  const goals = [mark(codeOf(3, 0), { right: 3, asked: 3, plays: 3 })];
  const user = open({ [progressOf(AINA.id)]: { body: { goals } } });
  expect(await howItGoes(/practising/)).toMatch(/^Aina: 1 practising, \d+ not practised yet$/);
  expect(await lineOf(codeOf(3, 0), user)).toHaveTextContent("Practising: 3 of 3 right so far");
});

test("each topic says how it's going with it, in the list and in full where it's open", async () => {
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await howItGoes(/1 doing well/);
  const [first, second] = topicsIn(madeUp(3));
  const left = (first?.objectives ?? []).filter(({ practice }) => practice === "game").length - 3;
  expect(await topicButton(first?.name ?? "")).toHaveTextContent(
    `1 doing well, 2 practising, ${String(left)} not yet`,
  );
  expect(await topicButton(second?.name ?? "")).toHaveTextContent("Not practised yet");
  await user.click(await topicButton(first?.name ?? ""));
  expect(await screen.findByRole("region", { name: first?.name ?? "" })).toHaveTextContent(
    `1 doing well, 2 practising, ${String(left)} not practised yet`,
  );
  // Its flower has a petal: for each goal, painted by how it's going.
  const flower = (await topicButton(first?.name ?? "")).querySelectorAll("[data-petal]");
  expect([...flower].map((petal) => petal.getAttribute("data-petal"))).toEqual([
    "full",
    "half",
    "half",
    ...Array<string>(left).fill("pale"),
  ]);
});

const LAST_TOPIC = topicsIn(madeUp(3)).at(-1);
const LAST_GOAL = LAST_TOPIC?.objectives.find(({ practice }) => practice === "game")?.code ?? "";
const LATER = { last_played: "2026-12-29T08:00:00Z" };

/** The first answers were all right, so there's nothing that's hard. */
const ALL_RIGHT = { right: 5, asked: 5, plays: 1 };
const NEXT = "Practise next";

/** Every goal of Year 3 was practised, and nothing's hard. */
const ALL_DONE = forGames(3).map(({ code }) =>
  mark(code, code === LAST_GOAL ? { ...ALL_RIGHT, ...LATER } : WELL),
);

test("with everything practised and nothing hard, the topic they practised last is open", async () => {
  open({ [progressOf(AINA.id)]: { body: { goals: ALL_DONE } } });
  expect(await screen.findByRole("region", { name: LAST_TOPIC?.name ?? "" })).toBeVisible();
  expect(await topicButton(LAST_TOPIC?.name ?? "")).toHaveAttribute("aria-current", "true");
  expect(within(await topicList()).getAllByRole("button")).toHaveLength(topicsIn(madeUp(3)).length);
});

const HARD = "What's hardest so far";
const NEW = "New to try";
/** What stands in one part of what's open, or in all of it */
const goalsShown = async (part?: string) => {
  const open = within(await screen.findByRole("region"));
  const lines = part ? within(open.getByRole("list", { name: part })) : open;
  return lines.getAllByRole("listitem").map(({ textContent }) => codeIn(textContent));
};
const codeIn = (words: string) => /\d\w+\.\d+/.exec(words)?.[0];
const codes = (...places: number[]) => places.map((i) => codeOf(3, i));

test("what needs practice most is open first, the hardest at the top, each with its topic", async () => {
  const goals = [...SOME, mark(LAST_GOAL, { ...LATER, right: 11, asked: 20 })];
  const user = open({ [progressOf(AINA.id)]: { body: { goals } } });
  const sheet = await screen.findByRole("region", { name: NEXT });
  expect(within(sheet).getByRole("heading", { name: HARD })).toBeVisible();
  expect(await goalsShown(HARD)).toEqual([codeOf(3, 2), LAST_GOAL, codeOf(3, 1)]);
  const [first] = within(sheet).getAllByRole("listitem");
  expect(first).toHaveTextContent("Practising: 9 of 18 right");
  expect(first).toHaveTextContent(topicsIn(madeUp(3))[0]?.name ?? "");
  // It's the first row of the list, and it counts nothing: that's what the topics do.
  const [row] = within(await topicList()).getAllByRole("button");
  expect(row).toHaveAttribute("aria-current", "true");
  expect(row).toHaveTextContent(/^Practise nextWhat's hard, what's new$/);
  // A game for it is one tap away.
  await user.click(within(first ?? sheet).getByRole("link", { name: /^Make a game:/ }));
  expect(await picked(codeOf(3, 2))).toBeVisible();
});

test("on a phone it's open too, and it closes and opens like any topic", async () => {
  screenIs("narrow", { still: true });
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  expect(await screen.findByRole("region", { name: new RegExp(NEXT) })).toBeVisible();
  expect(await goalsShown(HARD)).toEqual(codes(2, 1));
  await user.click(await topicButton(NEXT));
  expect(screen.queryByRole("region")).toBeNull();
  await user.click(await topicButton(topicsIn(madeUp(3))[1]?.name ?? ""));
  expect(await screen.findByRole("region")).not.toHaveAccessibleName(new RegExp(NEXT));
});

test.each([
  ["nothing was practised", []],
  ["every answer was right", [mark(codeOf(3, 0), ALL_RIGHT)]],
  ["it's going well", [mark(codeOf(3, 0), WELL)]],
])("when %s, there's only something new to try", async (_, goals) => {
  open({ [progressOf(AINA.id)]: { body: { goals } } });
  await howItGoes(/practis|doing well/);
  const sheet = await screen.findByRole("region", { name: NEXT });
  expect(await topicButton(NEXT)).toHaveTextContent(/^Practise nextSomething new to try$/);
  expect(sheet).not.toHaveTextContent(/hard/i);
  const [first = 0] = goals.length ? [1] : [0];
  // Beside the list there's a whole sheet of paper to fill.
  expect(await goalsShown(NEW)).toEqual(codes(...[0, 1, 2, 3, 4, 5].map((i) => first + i)));
  expect(await goalsShown()).toHaveLength(6);
});

test("with something hard there are fewer new ones, so the sheet is just as full", async () => {
  open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await screen.findByRole("region", { name: NEXT });
  expect(await goalsShown(HARD)).toHaveLength(2);
  expect(await goalsShown(NEW)).toHaveLength(4);
});

test("on a phone there are three new ones, so the topics aren't far below", async () => {
  screenIs("narrow", { still: true });
  open({ [progressOf(AINA.id)]: { body: { goals: [] } } });
  await screen.findByRole("region", { name: new RegExp(NEXT) });
  expect(await goalsShown(NEW)).toEqual(codes(0, 1, 2));
});

test("what's new starts in the topic they practised last, and each says its topic", async () => {
  const [, second] = topicsIn(madeUp(3));
  const [played, ...others] = second?.objectives ?? [];
  const goals = [mark(codeOf(3, 0), WELL), mark(played?.code ?? "", { ...ALL_RIGHT, ...LATER })];
  const user = open({ [progressOf(AINA.id)]: { body: { goals } } });
  const sheet = await screen.findByRole("region", { name: NEXT });
  // The topic has three more, and then the next topic begins.
  expect((await goalsShown(NEW)).slice(0, 3)).toEqual(others.slice(0, 3).map(({ code }) => code));
  const [line = sheet] = within(sheet).getAllByRole("listitem");
  expect(line).toHaveTextContent(second?.name ?? "");
  expect(line).toHaveTextContent("Not practised yet");
  await user.click(within(line).getByRole("link", { name: /^Make a game:/ }));
  expect(await picked(others[0]?.code ?? "")).toBeVisible();
});

test("with everything practised, there's only what's hard, and it doesn't say that anything's new", async () => {
  const goals = ALL_DONE.map((one) =>
    one.code === codeOf(3, 4) ? mark(one.code, { right: 9 }) : one,
  );
  open({ [progressOf(AINA.id)]: { body: { goals } } });
  const sheet = await screen.findByRole("region", { name: NEXT });
  expect(await goalsShown()).toEqual(codes(4));
  expect(sheet).not.toHaveTextContent(/new/i);
});

test("when a parent comes back to the page, Practise next is new too", async () => {
  let goals = SOME;
  const user = open({ [progressOf(AINA.id)]: () => ({ body: { goals } }) });
  await screen.findByRole("region", { name: NEXT });
  expect(await goalsShown(HARD)).toEqual(codes(2, 1));
  // They read a topic, and meanwhile the child plays: one goes well now, and another is hard.
  goals = [mark(codeOf(3, 1)), mark(codeOf(3, 2), WELL), mark(codeOf(3, 5), { right: 4 })];
  const [, second] = topicsIn(madeUp(3));
  await user.click(await topicButton(second?.name ?? ""));
  lookAgain();
  await howItGoes(/1 doing well, 2 practising/);
  // What they read is still open. The row has today's goals.
  expect(screen.getByRole("region")).toHaveAccessibleName(second?.name ?? "");
  await user.click(await topicButton(NEXT));
  expect(await goalsShown(HARD)).toEqual(codes(5, 1));
  expect(await goalsShown(NEW)).not.toContain(codeOf(3, 5));
});

test("a goal they're reading stays in Practise next while it's new, whatever the child plays", async () => {
  let goals = [mark(codeOf(3, 0), WELL)];
  open({ [progressOf(AINA.id)]: () => ({ body: { goals } }) });
  await screen.findByRole("region", { name: NEXT });
  expect(await goalsShown(NEW)).toEqual(codes(1, 2, 3, 4, 5, 6));
  // Meanwhile the child plays a topic further down, and one of these goals.
  const [played] = topicsIn(madeUp(3)).at(-2)?.objectives ?? [];
  goals = [
    ...goals,
    mark(played?.code ?? "", { ...ALL_RIGHT, ...LATER }),
    mark(codeOf(3, 2), ALL_RIGHT),
  ];
  lookAgain();
  await howItGoes(/2 practising/);
  expect(await goalsShown(NEW)).toEqual(codes(1, 3, 4, 5, 6, 7));
});

test("nor does it make room for something that gets hard meanwhile", async () => {
  let goals = [mark(codeOf(3, 0), WELL)];
  open({ [progressOf(AINA.id)]: () => ({ body: { goals } }) });
  await screen.findByRole("region", { name: NEXT });
  goals = [...goals, mark(LAST_GOAL, { ...LATER, right: 4 })];
  lookAgain();
  await screen.findByRole("heading", { name: HARD });
  expect(await goalsShown(HARD)).toEqual([LAST_GOAL]);
  expect(await goalsShown(NEW)).toEqual(codes(1, 2, 3, 4, 5, 6));
});

test("Practise next comes when something gets hard, and goes when nothing is left", async () => {
  let goals = ALL_DONE;
  open({ [progressOf(AINA.id)]: () => ({ body: { goals } }) });
  await screen.findByRole("region", { name: LAST_TOPIC?.name ?? "" });
  goals = ALL_DONE.map((one) => (one.code === LAST_GOAL ? mark(LAST_GOAL, { right: 9 }) : one));
  lookAgain();
  await within(await topicList()).findByText(NEXT);
  const row = await topicButton(NEXT);
  // What they were reading stays open.
  expect(row).toHaveAttribute("aria-current", "false");
  expect(screen.getByRole("region")).toHaveAccessibleName(LAST_TOPIC?.name ?? "");
  await userEvent.setup().click(row);
  expect(await goalsShown(HARD)).toEqual([LAST_GOAL]);
  goals = ALL_DONE;
  lookAgain();
  // It's gone while it was open, so the topic they practised last is open instead.
  expect(await screen.findByRole("region", { name: LAST_TOPIC?.name ?? "" })).toBeVisible();
  expect(within(await topicList()).queryByText(NEXT)).toBeNull();
});

test("what's hard comes from this child's own marks, also when the page changes to another", async () => {
  const twin = { ...DANISH, year: 3 };
  open({
    "GET /api/children": { body: [AINA, twin] },
    [progressOf(AINA.id)]: { body: { goals: SOME } },
    [progressOf(DANISH.id)]: { body: { goals: [mark(LAST_GOAL)] } },
  });
  await screen.findByRole("region", { name: NEXT });
  act(() => {
    window.history.pushState(null, "", `/syllabus#${DANISH.id}/maths`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(await screen.findByRole("heading", { name: /What Danish learns/ })).toBeVisible();
  expect(await screen.findByText(LAST_GOAL)).toBeVisible();
  expect(await goalsShown(HARD)).toEqual([LAST_GOAL]);
});

test("marks that come late change nothing about which topic is open", async () => {
  let answer: (reply: { body: unknown }) => void = () => undefined;
  open({
    [progressOf(AINA.id)]: () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  });
  const [first] = topicsIn(madeUp(3));
  const region = await screen.findByRole("region", { name: first?.name ?? "" });
  act(() => {
    answer({ body: { goals: [mark(LAST_GOAL, LATER)] } });
  });
  await howItGoes(/1 practising/);
  expect(screen.getByRole("region")).toBe(region);
  // What's hard is there now too, in a place that was kept for it. It's closed.
  expect(await topicButton(NEXT)).toHaveAttribute("aria-current", "false");
});

test("until we know, nothing says that a goal isn't practised", async () => {
  let answer: (reply: { body: unknown }) => void = () => undefined;
  const user = open({
    [progressOf(AINA.id)]: () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  });
  expect(await lineOf(codeOf(3, 0), user)).toBeVisible();
  expect(screen.queryByText(/practised yet/)).toBeNull();
  act(() => {
    answer({ body: { goals: SOME } });
  });
  expect((await screen.findAllByText("Not practised yet")).length).toBeGreaterThan(0);
});

test("one child's marks are never shown for the other", async () => {
  const user = open({
    [progressOf(AINA.id)]: { body: { goals: SOME } },
    [progressOf(DANISH.id)]: () => new Promise(() => undefined),
  });
  await howItGoes(/1 doing well/);
  act(() => {
    window.history.pushState(null, "", `/syllabus#${DANISH.id}/maths/3`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(await screen.findByRole("heading", { name: /What Year 3 learns/ })).toBeVisible();
  expect(await lineOf(codeOf(3, 0), user)).toBeVisible();
  expect(screen.queryByText(/doing well|practising/i)).toBeNull();
});

const picked = async (code: string) => {
  const words = forGames(3).find((goal) => goal.code === code)?.words ?? "";
  return await screen.findByRole("button", { name: `Take off: ${words}` });
};
const address = () => window.location.pathname + window.location.hash;

test("a goal opens Make a game for this child, with that goal picked", async () => {
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await howItGoes(/1 doing well/);
  const link = within(await lineOf(codeOf(3, 3), user)).getByRole("link", {
    name: /^Make a game:/,
  });
  await user.click(link);
  expect(await picked(codeOf(3, 3))).toBeVisible();
  expect(screen.getByText("1 of 3 picked.")).toBeVisible();
  expect(address()).toBe(`/make#${AINA.id}`);
});

test("Back leads to the same goal on the map again", async () => {
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await howItGoes(/1 doing well/);
  await user.click(within(await lineOf(codeOf(3, 0), user)).getByRole("link"));
  await picked(codeOf(3, 0));
  act(() => {
    window.history.back();
  });
  expect(await screen.findByRole("heading", { name: /What Aina learns/ })).toBeVisible();
  await waitFor(async () => {
    expect(within(await lineOf(codeOf(3, 0), user)).getByRole("link")).toHaveFocus();
  });
  // Another year has other goals.
  await user.click(screen.getByRole("link", { name: "Year 4" }));
  expect(address()).toBe(`/syllabus#${AINA.id}/maths/4`);
});

const goBack = () => {
  act(() => {
    window.history.back();
  });
};
const makeOf = (code: string) => {
  const words = forGames(3).find((goal) => goal.code === code)?.words ?? "";
  return screen.findByRole("link", { name: `Make a game: ${words}` });
};

test.each([
  ["what's hard", 1, "wide"],
  ["what's new", 4, "wide"],
  ["what's hard", 1, "narrow"],
  ["what's new", 4, "narrow"],
] as const)(
  "Back from a goal of Practise next leads to the same line there: %s, goal %i, %s",
  async (_, i, size) => {
    screenIs(size, { still: true });
    const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
    await screen.findByRole("region", { name: new RegExp(NEXT) });
    await user.click(await makeOf(codeOf(3, i)));
    await picked(codeOf(3, i));
    goBack();
    expect(await screen.findByRole("region", { name: new RegExp(NEXT) })).toBeVisible();
    await waitFor(async () => {
      expect(await makeOf(codeOf(3, i))).toHaveFocus();
    });
    expect(await goalsShown(HARD)).toEqual(codes(2, 1));
  },
);

test("if that goal is neither hard nor new by now, Back leads to it in its own topic", async () => {
  let goals = SOME;
  const user = open({ [progressOf(AINA.id)]: () => ({ body: { goals } }) });
  await screen.findByRole("region", { name: NEXT });
  await user.click(await makeOf(codeOf(3, 1)));
  await picked(codeOf(3, 1));
  goals = [mark(codeOf(3, 1), WELL)];
  goBack();
  const [first] = topicsIn(madeUp(3));
  expect(await screen.findByRole("region", { name: first?.name ?? "" })).toBeVisible();
  await waitFor(async () => {
    expect(await makeOf(codeOf(3, 1))).toHaveFocus();
  });
});

test("when a tablet is turned, there's room beside the list, and one topic is open there", async () => {
  let isWide = false;
  const turns: (() => void)[] = [];
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query.includes("width") ? isWide : true;
    },
    addEventListener: (_: string, then: () => void) => turns.push(then),
    removeEventListener: () => undefined,
  }));
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await user.click(await topicButton(NEXT));
  expect(screen.queryByRole("region")).toBeNull();
  isWide = true;
  act(() => {
    turns.forEach((then) => {
      then();
    });
  });
  expect(await screen.findByRole("region", { name: NEXT })).toBeVisible();
});

test("whoever comes back to Practise next waits for it, also when the marks take longer", async () => {
  let answer: (reply: { body: unknown }) => void = () => undefined;
  open(
    {
      [progressOf(AINA.id)]: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    },
    `/syllabus#${AINA.id}/maths/3/${codeOf(3, 1)}/next`,
  );
  await screen.findByRole("heading", { name: /What Aina learns/ });
  await act(() => vi.advanceTimersByTimeAsync(2_000));
  expect(screen.queryByRole("region")).toBeNull();
  act(() => {
    answer({ body: { goals: SOME } });
  });
  expect(await screen.findByRole("region", { name: NEXT })).toBeVisible();
  expect(await makeOf(codeOf(3, 1))).toHaveFocus();
});

test("once they're back, opening another topic doesn't lead to that goal again", async () => {
  screenIs("narrow", { still: true });
  const address = `/syllabus#${AINA.id}/maths/3/${codeOf(3, 1)}/next`;
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } }, address);
  await screen.findByRole("region", { name: new RegExp(NEXT) });
  expect(await makeOf(codeOf(3, 1))).toHaveFocus();
  // Its own topic has the same goal. The finger stays on the name.
  const home = await topicButton(topicsIn(madeUp(3))[0]?.name ?? "");
  await user.click(home);
  expect(await makeOf(codeOf(3, 1))).toBeVisible();
  expect(home).toHaveFocus();
});

test("Back to nests leads to the nests, not to the map", async () => {
  const user = open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await howItGoes(/1 doing well/);
  await user.click(within(await lineOf(codeOf(3, 0), user)).getByRole("link"));
  await picked(codeOf(3, 0));
  await user.click(screen.getByRole("button", { name: "Back to nests" }));
  expect(await screen.findByRole("heading", { name: "What will they play next?" })).toBeVisible();
});

test("a game can be made for a goal also while we don't know how it's going", async () => {
  const user = open({ [progressOf(AINA.id)]: { status: 500, body: {} } });
  await screen.findByText(/We can't show how it's going/);
  await user.click(within(await lineOf(codeOf(3, 1), user)).getByRole("link"));
  expect(await picked(codeOf(3, 1))).toBeVisible();
});

test("another year shows the marks and no buttons, and says why: a game is for the child's own year", async () => {
  const goals = [mark(codeOf(4, 0), WELL), mark(codeOf(4, 1))];
  const user = open({ [progressOf(AINA.id)]: { body: { goals } } }, `/syllabus#${AINA.id}/maths/4`);
  await howItGoes(/1 doing well/);
  expect(screen.getByRole("heading", { name: /What Year 4 learns/ })).toBeVisible();
  const line = await lineOf(codeOf(4, 0), user, 4);
  expect(line).toHaveTextContent("Doing well");
  expect(within(line).queryByRole("link")).toBeNull();
  expect(screen.getByText(/Games are always for/)).toHaveTextContent(
    "Games are always for Aina's own year, Year 3.",
  );
  // Neither what's hard nor what's new is pointed out, because nothing can be done about it here.
  expect(within(await topicList()).getAllByRole("button")).toHaveLength(topicsIn(madeUp(4)).length);
});

test("in the child's own year nothing has to be explained", async () => {
  open({ [progressOf(AINA.id)]: { body: { goals: SOME } } });
  await howItGoes(/1 doing well/);
  expect(screen.queryByText(/Games are always for/)).toBeNull();
});
