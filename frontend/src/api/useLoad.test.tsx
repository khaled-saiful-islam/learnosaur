import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { pass } from "../test/clock";
import { lookAgain } from "../test/lookAgain";
import { fakeServer } from "../test/server";
import { useLoad } from "./useLoad";

const Show = () => {
  const { data, problem } = useLoad<string>("/api/thing");
  return <p>{problem?.message ?? data ?? "waiting"}</p>;
};

/** An answer that arrives only when the test says so. */
function later(body: string) {
  let arrive = () => {};
  const waiting = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  return { answer: () => waiting.then(() => ({ body })), arrive };
}

test("an old answer that arrives late doesn't replace a newer one", async () => {
  const first = later("old");
  const second = later("new");
  fakeServer({ "GET /api/thing": [first.answer, second.answer] });
  render(<Show />);
  lookAgain();
  second.arrive();
  expect(await screen.findByText("new")).toBeInTheDocument();
  first.arrive();
  await pass(20);
  expect(screen.getByText("new")).toBeInTheDocument();
});

test("whoever asks waits for the newest answer, even if someone asks after them", async () => {
  const second = later("second");
  const third = later("third");
  fakeServer({ "GET /api/thing": [{ body: "first" }, second.answer, third.answer] });
  const { result } = renderHook(() => useLoad<string>("/api/thing"));
  await waitFor(() => {
    expect(result.current.data).toBe("first");
  });
  const seen: string[] = [];
  act(() => {
    void result.current.reload().then(() => seen.push("told"));
    void result.current.reload();
  });
  second.arrive();
  await pass(20);
  expect(seen).toEqual([]);
  third.arrive();
  await pass(20);
  expect(seen).toEqual(["told"]);
  expect(result.current.data).toBe("third");
});

test.each([
  ["the screen wakes up", document, new Event("visibilitychange")],
  ["the internet comes back", window, new Event("online")],
])("looks again when %s", async (_, target, event) => {
  fakeServer({ "GET /api/thing": [{ body: "old" }, { body: "new" }] });
  render(<Show />);
  expect(await screen.findByText("old")).toBeInTheDocument();
  act(() => {
    target.dispatchEvent(event);
  });
  expect(await screen.findByText("new")).toBeInTheDocument();
});

test("says so when nothing has ever arrived, even after looking again", async () => {
  fakeServer({ "GET /api/thing": { status: 500, body: { detail: "Broken." } } });
  render(<Show />);
  lookAgain();
  expect(await screen.findByText("Broken.")).toBeInTheDocument();
});

test("another address starts empty, and never shows the answer of the one before", async () => {
  const second = later("Danish's");
  fakeServer({ "GET /api/a1": { body: "Aina's" }, "GET /api/d2": second.answer });
  const seen: (string | null)[] = [];
  const { result, rerender } = renderHook(
    ({ path }) => {
      const loaded = useLoad<string>(path);
      seen.push(loaded.data);
      return loaded;
    },
    { initialProps: { path: "/api/a1" } },
  );
  await waitFor(() => {
    expect(result.current.data).toBe("Aina's");
  });
  seen.length = 0;
  rerender({ path: "/api/d2" });
  second.arrive();
  await waitFor(() => {
    expect(result.current.data).toBe("Danish's");
  });
  expect(seen).not.toContain("Aina's");
});

test("if another address can't be loaded, the answer before it doesn't come back", async () => {
  fakeServer({
    "GET /api/a1": { body: "Aina's" },
    "GET /api/d2": { status: 500, body: { detail: "Something went wrong." } },
  });
  const { result, rerender } = renderHook(({ path }) => useLoad<string>(path), {
    initialProps: { path: "/api/a1" },
  });
  await waitFor(() => {
    expect(result.current.data).toBe("Aina's");
  });
  rerender({ path: "/api/d2" });
  // Someone looks at another tab and comes back before the answer is there.
  lookAgain();
  await waitFor(() => {
    expect(result.current.problem).not.toBeNull();
  });
  expect(result.current).toMatchObject({ data: null, isOld: false });
});
