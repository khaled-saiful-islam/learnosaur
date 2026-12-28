import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AINA, DANISH } from "../../test/family";
import { button, later, openMaking, TO_PICK, TOGETHER } from "../../test/making";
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
  right: 14,
  asked: 18,
  plays: 2,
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

test("each goal says how it's going for the child the game is for", async () => {
  openMaking(PICKING, undefined, { [progressOf(AINA)]: OF_AINA });
  await screen.findAllByText("Not practised yet");
  expect(await line(ONE.code)).toHaveTextContent("Doing well: 17 of 18 right in the last 2 plays");
  expect(await line(TWO.code)).toHaveTextContent("Practising: 14 of 18 right in the last 2 plays");
  expect(await line(THREE.code)).toHaveTextContent("Not practised yet");
  expect(await line(APART.code)).not.toHaveTextContent(/practised yet|practising|doing well/i);
  // A screen reader hears it with the box.
  expect(await box(ONE.code)).toHaveAccessibleName(/Doing well: 17 of 18/);
  // Here a tap picks a goal. It doesn't lead to another page.
  expect(screen.queryByRole("link", { name: /^Make a game/ })).toBeNull();
  expect(screen.queryByText(/Tap a line with an egg/)).toBeNull();
});

test("picking a goal changes nothing about how it's going: an open flower means it goes well", async () => {
  const { user } = openMaking(PICKING, undefined, { [progressOf(AINA)]: OF_AINA });
  await screen.findAllByText("Not practised yet");
  for (const { code } of [ONE, TWO, THREE]) {
    const { textContent, firstElementChild: plant } = await line(code);
    const drawn = plant?.innerHTML;
    await user.click(await box(code));
    await later(600);
    expect(await box(code)).toBeChecked();
    expect((await line(code)).textContent).toBe(textContent);
    expect((await line(code)).firstElementChild?.innerHTML).toBe(drawn);
  }
});

/** A topic with two goals. Its flower mustn't look like a bud, because a bud means "Practising". */
test("a picked goal has the same flower as its topic", async () => {
  const { user } = openMaking(PICKING, undefined, { [progressOf(AINA)]: OF_AINA });
  await screen.findAllByText("Not practised yet");
  const petals = (part: Element | null | undefined) =>
    part?.querySelectorAll("[data-petal]").length ?? 0;
  const topics = screen
    .getAllByRole("region")
    .map((part) => ({ part, boxes: within(part).queryAllByRole("checkbox") }))
    .filter(({ boxes }) => boxes.length > 0);
  for (const { part, boxes } of topics) {
    const [first] = boxes;
    if (!first) continue;
    await user.click(first);
    await later(600);
    const bar = screen.getByText("1 of 3 picked").closest<HTMLElement>("[data-held]");
    expect(petals(bar)).toBe(petals(part.querySelector("h3")?.parentElement));
    expect(petals(bar)).toBeGreaterThanOrEqual(4);
    await user.click(first);
    await later(600);
  }
});

test("for the other child there are other marks", async () => {
  const { user } = openMaking(PICKING, undefined, {
    ...TWINS,
    [progressOf(AINA)]: OF_AINA,
    [progressOf(TWIN)]: { body: { goals: [mark(THREE.code, WELL)] } },
  });
  expect(await screen.findByText("Doing well")).toBeVisible();
  await user.click(await button("Done"));
  await user.click(await button("Aina"));
  await user.click(await button(/^Danish/));
  await user.click(await button(/^Pick what to practise/));
  await screen.findAllByText("Not practised yet");
  expect(await line(ONE.code)).toHaveTextContent("Not practised yet");
  expect(await line(THREE.code)).toHaveTextContent("Doing well");
});

test("one child's marks are never shown for the other, also while we wait", async () => {
  openMaking(PICKING, undefined, {
    ...TWINS,
    [progressOf(AINA)]: OF_AINA,
    [progressOf(TWIN)]: () => new Promise(() => undefined),
  });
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
  await user.click(await box(ONE.code));
  await user.click(await button("Done"));
  await user.click(await button("Suggest a prompt"));
  await later(0);
  await user.click(await button("Make this game"));
  await later(0);
  const asked = sent.filter(({ route }) => route.startsWith("POST /api/"));
  expect(asked).toHaveLength(2);
  // The new game's own ID is random, so look for the child's as a whole.
  expect(JSON.stringify(asked)).not.toMatch(/doing_well|practising|doing well|"a1"|Aina/i);
});
