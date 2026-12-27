import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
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
  await act(async () => {
    first.arrive();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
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
  await act(async () => {
    second.arrive();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(seen).toEqual([]);
  await act(async () => {
    third.arrive();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(seen).toEqual(["told"]);
  expect(result.current.data).toBe("third");
});

test.each([
  ["the screen wakes up", document, new Event("visibilitychange")],
  ["the internet comes back", window, new Event("online")],
  [
    "Back brings a page out of the browser's memory",
    window,
    Object.assign(new Event("pageshow"), { persisted: true }),
  ],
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
