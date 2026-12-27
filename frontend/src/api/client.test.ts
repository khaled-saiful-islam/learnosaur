import { expect, test, vi } from "vitest";
import { api, ApiError } from "./client";
import { fakeServer } from "../test/server";

test("sends and receives JSON", async () => {
  const sent = fakeServer({ "POST /api/thing": { status: 201, body: { id: 7 } } });
  await expect(api("/api/thing", { method: "POST", json: { name: "Aina" } })).resolves.toEqual({
    id: 7,
  });
  expect(sent).toEqual([{ route: "POST /api/thing", body: { name: "Aina" } }]);
});

test("copes with a reply that has nothing in it", async () => {
  fakeServer({ "POST /api/thing": { status: 204 } });
  await expect(api("/api/thing", { method: "POST" })).resolves.toBeUndefined();
});

test("passes on what the server says went wrong", async () => {
  fakeServer({
    "GET /api/thing": { status: 422, body: { detail: "Check it.", fields: ["email"] } },
  });
  const error: unknown = await api("/api/thing").catch((reason: unknown) => reason);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 422, message: "Check it.", fields: ["email"] });
});

test("has its own words when the reply isn't from our server", async () => {
  vi.stubGlobal("fetch", () =>
    Promise.resolve(new Response("<h1>Bad gateway</h1>", { status: 502 })),
  );
  await expect(api("/api/thing")).rejects.toMatchObject({
    status: 502,
    message: "Something went wrong on our side. Try again in a minute.",
  });
});

test.each([
  ["a web page", () => new Response("<h1>Sign in to the hotel's Wi-Fi</h1>")],
  ["nothing at all", () => new Response("")],
])("doesn't take %s for a good reply", async (_, reply) => {
  vi.stubGlobal("fetch", () => Promise.resolve(reply()));
  await expect(api("/api/thing")).rejects.toMatchObject({
    message: "Something went wrong on our side. Try again in a minute.",
  });
});

test("says so when a reply stops half-way", async () => {
  const halfWay = new ReadableStream({
    start: (stream) => {
      stream.enqueue(new TextEncoder().encode('{"role":'));
      stream.error(new DOMException("Too slow", "TimeoutError"));
    },
  });
  vi.stubGlobal("fetch", () => Promise.resolve(new Response(halfWay)));
  await expect(api("/api/thing")).rejects.toMatchObject({
    status: 0,
    message: "We can't reach Learnosaur. Check your internet and try again.",
  });
});

test("says so when the server can't be reached", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  await expect(api("/api/thing")).rejects.toMatchObject({
    status: 0,
    message: "We can't reach Learnosaur. Check your internet and try again.",
  });
});

test("gives up on a server that never answers", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    (_: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          reject(new DOMException("Too slow", "TimeoutError"));
        });
      }),
  );
  const late = expect(api("/api/thing")).rejects.toMatchObject({ status: 0 });
  await vi.advanceTimersByTimeAsync(14_999);
  expect(vi.getTimerCount()).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  await late;
  vi.useRealTimers();
});
