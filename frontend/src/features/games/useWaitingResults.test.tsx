import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Me } from "../../api/me";
import { lookAgain } from "../../test/lookAgain";
import { fakeServer } from "../../test/server";
import { saveResult } from "./results";
import { useWhenSaved } from "./useWhenSaved";
import { useWaitingResults } from "./useWaitingResults";

const childMe = (id: string): Me => ({
  role: "child",
  child: { id, nickname: "Aina", avatar: "trike" },
});
const PUT = "PUT /api/child/rounds/r1";
const SAVED = { body: { stars: 3, best_stars: 3 } };
const settle = () => act(async () => vi.advanceTimersByTimeAsync(50));

beforeEach(async () => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  await saveResult({ childId: "aina", roundId: "r1", tries: { i1: 1 } });
});
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

test("it's sent when the child comes in, and a page with stars hears about it once", async () => {
  const sent = fakeServer({ [PUT]: SAVED });
  const onSaved = vi.fn();
  // Two places, as in the app: the home shows stars, and the app sends what's waiting.
  const home = renderHook(() => {
    useWhenSaved(onSaved);
  });
  renderHook(() => {
    useWaitingResults(childMe("aina"));
  });
  await settle();
  lookAgain();
  await settle();
  expect(sent).toHaveLength(1);
  expect(onSaved).toHaveBeenCalledTimes(1);
  home.unmount();
  await saveResult({ childId: "aina", roundId: "r1", tries: { i1: 1 } });
  expect(onSaved).toHaveBeenCalledTimes(1);
});

test.each([
  ["the connection is back", () => window.dispatchEvent(new Event("online"))],
  ["someone comes back to the page", () => window.dispatchEvent(new Event("focus"))],
  ["half a minute has passed", () => vi.advanceTimersByTimeAsync(30_000)],
  ["the child comes home from a game", () => window.dispatchEvent(new Event("popstate"))],
])("it's sent when %s", async (_, happens) => {
  renderHook(() => {
    useWaitingResults(childMe("aina"));
  });
  await settle();
  const sent = fakeServer({ [PUT]: SAVED });
  await act(async () => {
    await happens();
  });
  await settle();
  expect(sent).toHaveLength(1);
});

test("another child doesn't send it, and forgetting the device removes it", async () => {
  const sent = fakeServer({});
  const { rerender } = renderHook(
    ({ me }) => {
      useWaitingResults(me);
    },
    { initialProps: { me: childMe("danish") } },
  );
  await settle();
  rerender({ me: { role: "device", child: null } });
  await settle();
  expect(JSON.stringify(Object.entries(localStorage))).toContain("r1");
  rerender({ me: { role: "guest", child: null } });
  await settle();
  expect(JSON.stringify(Object.entries(localStorage))).not.toContain("r1");
  expect(sent).toEqual([]);
});

test("nothing goes on after the page is gone", async () => {
  const { unmount } = renderHook(() => {
    useWaitingResults(childMe("aina"));
  });
  await settle();
  unmount();
  const sent = fakeServer({ [PUT]: SAVED });
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(120_000);
  expect(sent).toEqual([]);
});
