import { renderHook } from "@testing-library/react";
import { expect, test } from "vitest";
import { tapTime, useSecondTap } from "./useSecondTap";

const guard = () => renderHook(() => useSecondTap()).result.current;

test("a second tap on the same thing within half a second doesn't count", () => {
  const isSecondTap = guard();
  expect(isSecondTap("nest", 1_000)).toBe(false);
  expect(isSecondTap("nest", 1_200)).toBe(true);
  expect(isSecondTap("nest", 1_800)).toBe(false);
});

test("something else can be tapped at once", () => {
  const isSecondTap = guard();
  expect(isSecondTap("top", 1_000)).toBe(false);
  expect(isSecondTap("bottom", 1_100)).toBe(false);
});

test("a child who keeps tapping is heard again after half a second", () => {
  const isSecondTap = guard();
  const taps = [0, 300, 600, 900, 1_200].map((at) => isSecondTap("plate", at));
  expect(taps).toEqual([false, true, false, true, false]);
});

test("keys and screen readers don't double-tap", () => {
  const isSecondTap = guard();
  const key = tapTime({ detail: 0, timeStamp: 5 });
  expect(tapTime({ detail: 1, timeStamp: 5 })).toBe(5);
  expect([isSecondTap("plate", key), isSecondTap("plate", key)]).toEqual([false, false]);
});
