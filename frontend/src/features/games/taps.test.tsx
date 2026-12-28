import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { fakePhone } from "../../test/phone";
import { asked, nest, question } from "../../test/play";
import { SAMPLES } from "../../test/samples";
import type { SortContent } from "./content";
import { Game } from "./Game";
import { PHRASES } from "./phrases";
import { startWithSound } from "./sounds";

/** Taps that a child didn't mean for the egg that's there now. */

const SORTING = SAMPLES.find(({ content, year }) => content.type === "sort" && year === 3)
  ?.content as SortContent;
/** Two eggs, so the end comes soon */
const SHORT: SortContent = { ...SORTING, items: SORTING.items.slice(0, 2) };

const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
/** In a browser, events use this clock too. */
const clock = () => performance.now();
/** A tap, and when the finger came down */
function tapAt(button: HTMLElement, at: number) {
  const tap = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 });
  Object.defineProperty(tap, "timeStamp", { value: at });
  fireEvent(button, tap);
}
const isDone = (count: number, all: number) =>
  screen.getByRole("img", { name: `${String(count)} of ${String(all)} done` });

/** With movement, as on most devices */
function start(content: SortContent, listen = false) {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined }));
  fakePhone();
  const onFinish = vi.fn();
  render(
    <Game
      id="g1"
      title="Rounding nests"
      content={content}
      listen={listen}
      onFinish={onFinish}
      onLeave={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  return onFinish;
}
beforeEach(startWithSound);

async function bringHome(content: SortContent) {
  const now = question();
  tapAt(nest(asked(content).right), clock() + 1_000);
  await waitFor(
    () => {
      expect(question()).not.toBe(now);
    },
    { timeout: 3_000, interval: 5 },
  );
  return clock();
}

test("a tap that came with the new egg was meant for the last one", async () => {
  start(SORTING);
  const cameAt = await bringHome(SORTING);
  // The dinosaur is ready again before the child has had a look.
  await wait(400);
  tapAt(nest(asked(SORTING).wrong), cameAt + 300);
  await wait(800);
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();
  tapAt(nest(asked(SORTING).wrong), cameAt + 700);
  expect(await screen.findByText(PHRASES.notQuite)).toBeInTheDocument();
});

test("hearing something is never too soon", async () => {
  start(SORTING, true);
  const cameAt = await bringHome(SORTING);
  const { right } = asked(SORTING);
  const hear = screen.getByRole("button", { name: `Hear "${right}"` });
  tapAt(hear, cameAt + 20);
  await waitFor(() => {
    expect(hear).toHaveClass("bg-yolk");
  });
});

test("after the last egg nothing more goes into a nest", async () => {
  const onFinish = start(SHORT);
  await bringHome(SHORT);
  await wait(400);
  const last = nest(asked(SHORT).right);
  tapAt(last, clock() + 1_000);
  await waitFor(() => {
    expect(isDone(2, 2)).toBeInTheDocument();
  });
  /** Each one has its own place in the pile, also once it has hatched. */
  const eggs = () => document.querySelectorAll("[data-bowl] [style*='z-index']").length;
  expect(eggs()).toBe(2);
  await wait(60);
  tapAt(last, clock() + 1_000);
  await wait(900);
  expect(eggs()).toBe(2);
  expect(onFinish).toHaveBeenCalledTimes(1);
});
