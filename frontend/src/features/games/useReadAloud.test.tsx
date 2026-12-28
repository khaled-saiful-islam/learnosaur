import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GameContext, type GameNow } from "./GameContext";
import { useReadAloud } from "./useReadAloud";

const say = vi.fn();
const NOW: GameNow = {
  phase: "playing",
  listen: true,
  readsItself: true,
  asking: false,
  calm: true,
  voice: { canSpeak: true, speaking: null, say, stop: vi.fn(), unlock: vi.fn() },
  why: null,
  onAsked: vi.fn(),
  done: 0,
  total: 3,
};

let now = NOW;
const wrapper = ({ children }: { children: ReactNode }) => (
  <GameContext value={now}>{children}</GameContext>
);
function show() {
  const { rerender } = renderHook(
    ({ what }) => {
      useReadAloud(what, () => [what]);
    },
    { wrapper, initialProps: { what: "one" } },
  );
  act(() => {
    vi.runAllTimers();
  });
  return (what: string, change: Partial<GameNow> = {}) => {
    now = { ...now, ...change };
    rerender({ what });
    act(() => {
      vi.runAllTimers();
    });
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  say.mockClear();
  now = NOW;
});
afterEach(() => {
  vi.useRealTimers();
});

test("something new is read once", () => {
  const next = show();
  next("one");
  next("two");
  expect(say.mock.calls).toEqual([[["one"]], [["two"]]]);
});

test("what comes while the child is asked about stopping waits until they go on", () => {
  const next = show();
  next("two", { asking: true });
  expect(say).toHaveBeenCalledTimes(1);
  next("two", { asking: false });
  expect(say.mock.calls).toEqual([[["one"]], [["two"]]]);
});

test("nothing new meanwhile: then it isn't read again", () => {
  const next = show();
  next("one", { asking: true });
  next("one", { asking: false });
  expect(say).toHaveBeenCalledTimes(1);
});
