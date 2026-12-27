import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";

test("shows that the server is working", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ status: "ok" })));
  render(<App />);
  expect(await screen.findByText("Server: ok")).toBeInTheDocument();
});

test("gives up waiting for a server that never answers", async () => {
  const giveUp = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(giveUp.signal);
  const neverAnswers = (_: string, { signal }: RequestInit) =>
    new Promise((_resolve, reject) => {
      signal?.addEventListener("abort", () => {
        reject(new DOMException("Too slow", "TimeoutError"));
      });
    });
  vi.stubGlobal("fetch", vi.fn(neverAnswers));
  render(<App />);
  expect(screen.getByText("Server: checking…")).toBeInTheDocument();
  giveUp.abort();
  expect(await screen.findByText("Server: not working. Try again soon.")).toBeInTheDocument();
});

test.each([
  ["replies with an error", () => Promise.resolve(new Response(null, { status: 503 }))],
  ["can't be reached", () => Promise.reject(new TypeError("Failed to fetch"))],
])("says so when the server %s", async (_, reply) => {
  vi.stubGlobal("fetch", vi.fn(reply));
  render(<App />);
  expect(await screen.findByText("Server: not working. Try again soon.")).toBeInTheDocument();
});
