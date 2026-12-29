import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { App } from "../../App";
import { AINA, DANISH } from "../../test/family";
import { fakeServer, me } from "../../test/server";
import { madeUp } from "../../test/syllabus";
import { screenIs } from "../../test/topics";

const PROGRESS = `GET /api/children/${AINA.id}/progress?subject=maths`;
const DOWN = { status: 500, body: { detail: "Something went wrong." } };
const MISSING = "We can't show how it's going right now, but everything to learn is here.";
const [FIRST_AREA] = madeUp(3).areas;
const CODE = FIRST_AREA?.topics[0]?.objectives[0]?.code ?? "";

function open(routes: Parameters<typeof fakeServer>[0]) {
  window.history.replaceState(null, "", `/syllabus#${AINA.id}/maths`);
  fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [AINA, DANISH] },
    "GET /api/syllabus/maths?year=3": { body: madeUp(3) },
    ...routes,
  });
  render(<App />);
  return userEvent.setup();
}

beforeEach(() => {
  screenIs("wide");
});

test("if progress can't be loaded, the list opens, says so, and can try again", async () => {
  const user = open({ [PROGRESS]: [DOWN, DOWN, { body: { goals: [] } }] });
  expect(await screen.findByText(MISSING)).toBeVisible();
  expect(await screen.findByText(CODE)).toBeVisible();
  expect(screen.queryByText(/practised yet/i)).toBeNull();
  const again = screen.getByRole("button", { name: "Try again" });
  await user.click(again);
  // Still no luck: nothing goes away, and the button is still in hand.
  expect(await screen.findByRole("button", { name: "Try again" })).toHaveFocus();
  expect(screen.getByText(MISSING)).toBeVisible();
  await user.click(again);
  // The button is gone, and they go on from what stands in its place.
  const answer = await screen.findByText(/hasn't practised any of this yet/);
  expect(answer.closest("[tabindex]")).toHaveFocus();
  expect(screen.queryByText(MISSING)).toBeNull();
});

test("while it tries again, the message stays where it is", async () => {
  let answer: (reply: { body: unknown }) => void = () => undefined;
  const slowly = () =>
    new Promise<{ body: unknown }>((resolve) => {
      answer = resolve;
    });
  const user = open({ [PROGRESS]: [DOWN, slowly] });
  await user.click(await screen.findByRole("button", { name: "Try again" }));
  expect(screen.getByRole("button", { name: "Trying…" })).toHaveFocus();
  expect(screen.getByText(MISSING)).toBeVisible();
  await act(async () => {
    answer({ body: { goals: [] } });
    await Promise.resolve();
  });
  expect(screen.queryByText(MISSING)).toBeNull();
});

test("if the list can't be loaded either, there's one message, about the list", async () => {
  open({ [PROGRESS]: DOWN, "GET /api/syllabus/maths?year=3": DOWN });
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  expect(screen.queryByText(MISSING)).toBeNull();
  expect(screen.getAllByRole("button", { name: "Try again" })).toHaveLength(1);
});
