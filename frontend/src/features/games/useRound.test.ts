import { act, renderHook } from "@testing-library/react";
import { expect, test } from "vitest";
import { SAMPLES } from "../../test/samples";
import { itemsOf, useRound } from "./useRound";

const CONTENT = SAMPLES[0]?.content as (typeof SAMPLES)[number]["content"];
const [FIRST = "", SECOND = ""] = itemsOf(CONTENT).map(({ id }) => id);

test("an item that's done stays as it was, whatever comes after it", () => {
  const { result } = renderHook(() => useRound(CONTENT));
  act(() => {
    expect(result.current.record(FIRST, false)).not.toBeNull();
    expect(result.current.record(FIRST, true)).not.toBeNull();
    // Before React has drawn anything, and again after it has
    expect(result.current.record(FIRST, true)).toBeNull();
  });
  act(() => {
    expect(result.current.record(FIRST, false)).toBeNull();
  });
  expect(result.current.tries).toEqual({ [FIRST]: 2 });
  expect(result.current.done).toEqual([FIRST]);
  expect(result.current.why).toBeNull();
});

test("a child who keeps trying never makes a result the server can't take", () => {
  const { result } = renderHook(() => useRound(CONTENT));
  act(() => {
    for (let i = 0; i < 120; i++) result.current.record(FIRST, false);
    result.current.record(FIRST, true);
  });
  expect(result.current.tries).toEqual({ [FIRST]: 99 });
  expect(result.current.done).toEqual([FIRST]);
});

test("an item the game doesn't have is never counted", () => {
  const { result } = renderHook(() => useRound(CONTENT));
  act(() => {
    expect(result.current.record("someone-elses", true)).toBeNull();
  });
  expect(result.current.tries).toEqual({});
});

test("it's over when every item is done, and not before", () => {
  const { result } = renderHook(() => useRound(CONTENT));
  act(() => {
    result.current.record(SECOND, true);
  });
  expect(result.current.isOver()).toBe(false);
  act(() => {
    for (const { id } of itemsOf(CONTENT)) result.current.record(id, true);
  });
  expect(result.current.isOver()).toBe(true);
  act(() => {
    result.current.again();
  });
  expect(result.current.isOver()).toBe(false);
});
