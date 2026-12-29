import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AINA, DANISH } from "../../test/family";
import { button, later, openMaking, TO_PICK, TOGETHER } from "../../test/making";
import { madeUp } from "../../test/syllabus";
import { openTopic, screenIs, topicButton, topicsIn } from "../../test/topics";
import type { Mark } from "../progress/marks";
import { GOALS, makeFor } from "./address";

/** The same marks as on the map, where a parent picks what a game should practise (MAKE-11). */

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const [ONE, TWO, THREE] = TO_PICK;
const [APART] = TOGETHER;
if (!ONE || !TWO || !THREE || !APART) throw new Error("Too few goals");
const mark = (code: string, part: Partial<Mark> = {}): Mark => ({
  code,
  state: "practising",
  right: 15,
  asked: 18,
  plays: 1,
  last_played: "2026-12-28T09:30:00Z",
  ...part,
});
const WELL = { state: "doing_well", right: 17 } as const;
const progressOf = ({ id }: { id: string }) => `GET /api/children/${id}/progress?subject=maths`;
const OF_AINA = { body: { goals: [mark(ONE.code, WELL), mark(TWO.code)] } };
/** Danish, but in Aina's year: the same goals, and other marks */
const TWIN = { ...DANISH, year: 3 };
const TWINS = { "GET /api/children": { body: [AINA, TWIN] } };

const PICKING = makeFor(AINA.id, GOALS);
const line = async (code: string) => {
  const found = (await screen.findByText(code)).closest("li");
  if (!found) throw new Error(`${code} isn't in a list`);
  return found;
};
const box = async (code: string) => within(await line(code)).getByRole("checkbox");
/** Practise next is open first. The goals of these tests are all in the first topic. */
const openFirstTopic = async ({ user }: Pick<ReturnType<typeof openMaking>, "user">) => {
  await user.click(await topicButton(topicsIn(madeUp(3))[0]?.name ?? ""));
};

test("each goal says how it's going for the child the game is for", async () => {
  const page = openMaking(PICKING, undefined, { [progressOf(AINA)]: OF_AINA });
  await screen.findAllByText("Not practised yet");
  await openFirstTopic(page);
  expect(await line(ONE.code)).toHaveTextContent("Doing well: 17 of 18 right");
  expect(await line(TWO.code)).toHaveTextContent("Practising: 15 of 18 right");
  expect(await line(THREE.code)).toHaveTextContent("Not practised yet");
  expect(await line(APART.code)).not.toHaveTextContent(/practised yet|practising|doing well/i);
  // A screen reader hears it with the box.
  expect(await box(ONE.code)).toHaveAccessibleName(/Doing well: 17 of 18/);
  // Here a tap picks a goal. It doesn't lead to another page.
  expect(screen.queryByRole("link", { name: /^Make a game/ })).toBeNull();
});

test("picking a goal changes nothing about how it's going: an open flower means it goes well", async () => {
  const { user } = openMaking(PICKING, undefined, { [progressOf(AINA)]: OF_AINA });
  await screen.findAllByText("Not practised yet");
  await openFirstTopic({ user });
  for (const { code } of [ONE, TWO, THREE]) {
    const { textContent } = await line(code);
    const sign = async () => (await line(code)).querySelector("[data-sign]")?.innerHTML;
    const drawn = await sign();
    await user.click(await box(code));
    await later(600);
    expect(await box(code)).toBeChecked();
    expect((await line(code)).textContent).toBe(textContent);
    expect(await sign()).toBe(drawn);
    expect(drawn).toBeTruthy();
  }
});

/** A topic with two goals. Its flower mustn't look like a bud, because a bud means "Practising". */
test("a picked goal has the same flower as its topic", async () => {
  const { user } = openMaking(PICKING, undefined, { [progressOf(AINA)]: OF_AINA });
  await screen.findAllByText("Not practised yet");
  const petals = (part: Element | null | undefined) =>
    part?.querySelectorAll("[data-petal]").length ?? 0;
  for (const { name, objectives } of topicsIn(madeUp(3))) {
    if (objectives.every(({ practice }) => practice === "together")) continue;
    await user.click(await topicButton(name));
    await later(600);
    const [first] = within(await openTopic()).getAllByRole("checkbox");
    if (!first) throw new Error(`Nothing to pick in ${name}`);
    await user.click(first);
    await later(600);
    const bar = screen.getByText("1 of 3 picked").closest<HTMLElement>("[data-held]");
    expect(petals(bar)).toBe(petals(await topicButton(name)));
    expect(petals(bar)).toBeGreaterThanOrEqual(4);
    await user.click(first);
    await later(600);
  }
});

test("what's hardest and what's new are open first, and can be picked right there", async () => {
  const hard = [mark(TWO.code, { right: 9 }), mark(THREE.code, { right: 6 })];
  const { user } = openMaking(PICKING, undefined, {
    [progressOf(AINA)]: { body: { goals: hard } },
  });
  const next = await screen.findByRole("region", { name: /^Practise next/ });
  const boxesOf = (part: string) =>
    within(within(next).getByRole("list", { name: part })).getAllByRole("checkbox");
  const boxes = boxesOf("What's hardest so far");
  expect(boxes).toHaveLength(2);
  expect(boxesOf("New to try")[0]).toHaveAccessibleName(new RegExp(ONE.code));
  expect(boxes[0]).toHaveAccessibleName(new RegExp(`${THREE.code}.*6 of 18 right`));
  await user.click(boxes[0] ?? next);
  expect(screen.getByText("1 of 3 picked")).toBeVisible();
  // It's picked in its own topic too.
  await later(600);
  const home = topicsIn(madeUp(3)).find(({ objectives }) =>
    objectives.some(({ code }) => code === THREE.code),
  );
  await user.click(await topicButton(home?.name ?? ""));
  expect(await box(THREE.code)).toBeChecked();
});

test("on a phone it's the first row and closed, or three goals would look like the whole choice", async () => {
  screenIs("narrow", { still: true });
  const hard = [mark(TWO.code, { right: 9 })];
  const { user } = openMaking(PICKING, undefined, {
    [progressOf(AINA)]: { body: { goals: hard } },
  });
  const row = await topicButton("Practise next");
  expect(row).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("region")).toBeNull();
  await user.click(row);
  expect(await box(TWO.code)).not.toBeChecked();
});

test("for the other child there are other marks", async () => {
  const { user } = openMaking(PICKING, undefined, {
    ...TWINS,
    [progressOf(AINA)]: OF_AINA,
    [progressOf(TWIN)]: { body: { goals: [mark(THREE.code, WELL)] } },
  });
  await openFirstTopic({ user });
  expect(await screen.findByText("Doing well")).toBeVisible();
  await user.click(await button("Done"));
  await user.click(await button("Aina"));
  await user.click(await button(/^Danish/));
  await user.click(await button(/^Pick what to practise/));
  await screen.findAllByText("Not practised yet");
  await openFirstTopic({ user });
  expect(await line(ONE.code)).toHaveTextContent("Not practised yet");
  expect(await line(THREE.code)).toHaveTextContent("Doing well");
});

test("one child's marks are never shown for the other, also while we wait", async () => {
  const page = openMaking(PICKING, undefined, {
    ...TWINS,
    [progressOf(AINA)]: OF_AINA,
    [progressOf(TWIN)]: () => new Promise(() => undefined),
  });
  await openFirstTopic(page);
  expect(await screen.findByText("Doing well")).toBeVisible();
  act(() => {
    window.history.replaceState(null, "", makeFor(TWIN.id, GOALS));
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(await line(ONE.code)).toBeVisible();
  expect(screen.queryByText(/Doing well|Practising|practised yet/)).toBeNull();
});

test("without the marks a goal can still be picked, and the page says so", async () => {
  const { user } = openMaking(PICKING, undefined, {
    [progressOf(AINA)]: [{ status: 500, body: {} }, OF_AINA],
  });
  expect(await screen.findByText(/We can't show how it's going right now/)).toBeVisible();
  await user.click(await box(TWO.code));
  expect(screen.getByText("1 of 3 picked")).toBeVisible();
  await user.click(await button("Try again"));
  await screen.findAllByText("Not practised yet");
  expect(await line(TWO.code)).toHaveTextContent("Practising");
  expect(await box(TWO.code)).toBeChecked();
});

test("nothing about the child goes along with the goals (SAFE-4)", async () => {
  const { user, sent } = openMaking(PICKING, undefined, {
    [progressOf(AINA)]: OF_AINA,
    "POST /api/prompts": { body: { prompt: "Counting, with eggs", goals: [ONE.code] } },
  });
  await screen.findAllByText("Not practised yet");
  await openFirstTopic({ user });
  await user.click(await box(ONE.code));
  await user.click(await button("Done"));
  await user.click(await button("Suggest an idea"));
  await later(0);
  await user.click(await button("Make this game"));
  await later(0);
  const asked = sent.filter(({ route }) => route.startsWith("POST /api/"));
  expect(asked).toHaveLength(2);
  // The new game's own ID is random, so look for the child's as a whole.
  expect(JSON.stringify(asked)).not.toMatch(/doing_well|practising|doing well|"a1"|Aina/i);
});
