import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeServer, takeSurprises } from "../../test/server";
import { forgetResults, onSaved, saveResult, sendWaiting, type Result } from "./results";

const AINA = "child-aina";
const DANISH = "child-danish";
const result = (roundId: string, childId = AINA): Result => ({
  childId,
  roundId,
  tries: { i1: 1, i2: 3 },
});
const PUT = (roundId: string) => `PUT /api/child/rounds/${roundId}`;
const SAVED = { body: { stars: 2, best_stars: 3 } };
const NOT_FOUND = { status: 404, body: { detail: "We can't find that." } };
const inside = (id: string | null) => ({
  body: id
    ? { role: "child", child: { id, nickname: "Somebody", avatar: "trike" } }
    : { role: "device", child: null },
});
const noConnection = () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
};
/** Everything on the device, in one text. */
const onDevice = () => JSON.stringify(Object.entries(localStorage));

beforeEach(() => {
  localStorage.clear();
  forgetResults();
});
afterEach(() => {
  localStorage.clear();
});

test("a result is saved, and the server's stars come back", async () => {
  const sent = fakeServer({ [PUT("r1")]: SAVED });
  expect(await saveResult(result("r1"))).toEqual({ how: "saved", stars: 2, best_stars: 3 });
  expect(sent).toEqual([{ route: PUT("r1"), body: { tries: { i1: 1, i2: 3 } } }]);
  expect(onDevice()).not.toContain("r1");
});

test("without a connection it's kept, and sent once when it's back", async () => {
  noConnection();
  expect(await saveResult(result("r1"))).toEqual({ how: "waiting", needsPin: false });
  const sent = fakeServer({ [PUT("r1")]: SAVED });
  // The connection, the window and the child's page may all say so at the same moment.
  await Promise.all([sendWaiting(AINA), sendWaiting(AINA), sendWaiting(AINA)]);
  await sendWaiting(AINA);
  expect(sent.map(({ route }) => route)).toEqual([PUT("r1")]);
  expect(sent[0]?.body).toEqual({ tries: { i1: 1, i2: 3 } });
});

test("it's already kept while it's being sent, in case the page closes", async () => {
  let kept = "";
  fakeServer({
    [PUT("r1")]: () => {
      kept = onDevice();
      return SAVED;
    },
  });
  await saveResult(result("r1"));
  expect(kept).toContain("r1");
});

test.each([500, 502, 503, 429])("a server in trouble (%i) gets it later", async (status) => {
  fakeServer({ [PUT("r1")]: { status, body: { detail: "Not now" } } });
  expect(await saveResult(result("r1"))).toEqual({ how: "waiting", needsPin: false });
  const sent = fakeServer({ [PUT("r1")]: SAVED });
  await sendWaiting(AINA);
  expect(sent).toHaveLength(1);
});

test("several results are sent, the oldest first, and one problem doesn't stop the rest", async () => {
  noConnection();
  for (const id of ["r1", "r2", "r3"]) await saveResult(result(id));
  const sent = fakeServer({
    [PUT("r1")]: SAVED,
    [PUT("r2")]: [{ status: 500, body: { detail: "Oops" } }, SAVED],
    [PUT("r3")]: SAVED,
  });
  const heard = vi.fn();
  const stop = onSaved(heard);
  for (const saved of [2, 3, 3]) {
    await sendWaiting(AINA);
    expect(heard).toHaveBeenCalledTimes(saved);
  }
  stop();
  expect(sent.map(({ route }) => route)).toEqual(["r1", "r2", "r3", "r2"].map(PUT));
});

test("a result finished while another is being sent isn't lost", async () => {
  noConnection();
  await saveResult(result("r1"));
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const sent = fakeServer({
    [PUT("r1")]: async () => {
      await held;
      return SAVED;
    },
    [PUT("r2")]: SAVED,
  });
  const first = sendWaiting(AINA);
  const second = saveResult(result("r2"));
  release();
  await first;
  expect(await second).toMatchObject({ how: "saved" });
  await sendWaiting(AINA);
  expect(sent.map(({ route }) => route)).toEqual([PUT("r1"), PUT("r2")]);
});

test("another child on the same device never sends it, and it waits for its own", async () => {
  noConnection();
  await saveResult(result("r1", AINA));
  const nothing = fakeServer({});
  await sendWaiting(DANISH);
  expect(nothing).toEqual([]);
  const sent = fakeServer({ [PUT("r1")]: SAVED });
  await sendWaiting(AINA);
  expect(sent).toHaveLength(1);
});

// Another tab may have changed who is playing. To the server, Aina's round then looks missing.
test.each([
  ["another child", true, inside(DANISH)],
  ["nobody", true, inside(null)],
  ["who knows", false, { status: 500, body: { detail: "Oops" } }],
])("a refusal while %s is inside doesn't lose it", async (_, needsPin, me) => {
  fakeServer({ [PUT("r1")]: NOT_FOUND, "GET /api/me": me });
  expect(await saveResult(result("r1"))).toEqual({ how: "waiting", needsPin });
  const sent = fakeServer({ [PUT("r1")]: SAVED });
  await sendWaiting(AINA);
  expect(sent).toHaveLength(1);
});

test.each([400, 404, 422])(
  "one that the server refuses its own child is dropped",
  async (status) => {
    fakeServer({
      [PUT("r1")]: { status, body: { detail: "No" } },
      "GET /api/me": inside(AINA),
    });
    expect(await saveResult(result("r1"))).toEqual({ how: "refused" });
    expect(onDevice()).not.toContain("r1");
    await sendWaiting(AINA);
    expect(takeSurprises()).toEqual([]);
  },
);

// A hotel's Wi-Fi page answers everything itself.
test("a reply that isn't our server's doesn't count", async () => {
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("<h1>Sign in to Wi-Fi</h1>")));
  expect(await saveResult(result("r1"))).toEqual({ how: "waiting", needsPin: false });
});

test("signing out leaves nothing behind", async () => {
  noConnection();
  await saveResult(result("r1"));
  forgetResults();
  expect(onDevice()).not.toContain("r1");
  expect(onDevice()).not.toContain(AINA);
  fakeServer({});
  await sendWaiting(AINA);
});

test("only IDs and tries are stored, whatever else someone passes in", async () => {
  noConnection();
  await saveResult({ ...result("r1"), nickname: "Aina" } as Result);
  expect(onDevice()).not.toContain("Aina");
  expect(onDevice()).toContain("r1");
});

test("results from more than 30 days ago are forgotten", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    noConnection();
    await saveResult(result("r1"));
    vi.setSystemTime(Date.now() + 31 * 24 * 60 * 60 * 1000);
    fakeServer({});
    await sendWaiting(AINA);
    expect(onDevice()).not.toContain("r1");
  } finally {
    vi.useRealTimers();
  }
});

test("a device that can't store anything still sends it while the app is open", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  noConnection();
  await saveResult(result("r1"));
  const sent = fakeServer({ [PUT("r1")]: SAVED });
  await sendWaiting(AINA);
  await sendWaiting(AINA);
  expect(sent).toHaveLength(1);
});

test("a device that fills up halfway doesn't send anything twice", async () => {
  noConnection();
  await saveResult(result("r1"));
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  await saveResult(result("r2"));
  const sent = fakeServer({ [PUT("r1")]: SAVED, [PUT("r2")]: SAVED });
  for (let time = 0; time < 3; time++) await sendWaiting(AINA);
  expect(sent.map(({ route }) => route)).toEqual([PUT("r1"), PUT("r2")]);
});

test.each(["not json", "null", "{}", '[{"childId":1}]', '["r1",null]'])(
  "stored rubbish (%s) is ignored, and saving still works",
  async (rubbish) => {
    localStorage.setItem("learnosaur-results", rubbish);
    noConnection();
    await saveResult(result("r1"));
    const sent = fakeServer({ [PUT("r1")]: SAVED });
    await sendWaiting(AINA);
    expect(sent).toHaveLength(1);
  },
);

/** "Play again" starts its round while the child already plays, so the start itself can get lost. */
const START = "POST /api/child/games/g1/rounds";
const again = (roundId: string) => ({ ...result(roundId), gameId: "g1" });

/** A server that only knows a round after it was started */
function serverWithoutRound(start: { status?: number; body: unknown } = { body: {} }) {
  let isStarted = false;
  return fakeServer({
    [PUT("r1")]: () => (isStarted ? SAVED : NOT_FOUND),
    [START]: () => {
      isStarted = (start.status ?? 200) < 400;
      return start;
    },
    "GET /api/me": inside(AINA),
  });
}
const changes = (sent: { route: string }[]) =>
  sent.map(({ route }) => route).filter((route) => !route.startsWith("GET"));

test("a round whose start got lost is started first, and then saved", async () => {
  noConnection();
  await saveResult(again("r1"));
  const sent = serverWithoutRound();
  await sendWaiting(AINA);
  expect(changes(sent)).toEqual([PUT("r1"), START, PUT("r1")]);
  expect(sent.find(({ route }) => route === START)?.body).toEqual({ id: "r1" });
  expect(onDevice()).not.toContain("r1");
});

test("the stars of such a round come back too", async () => {
  serverWithoutRound();
  expect(await saveResult(again("r1"))).toEqual({ how: "saved", stars: 2, best_stars: 3 });
});

test.each([500, 503, 429])("it waits if the start fails for now (%i)", async (status) => {
  serverWithoutRound({ status, body: { detail: "Not now" } });
  expect(await saveResult(again("r1"))).toEqual({ how: "waiting", needsPin: false });
  expect(onDevice()).toContain("r1");
});

test("it waits if the connection drops before the start", async () => {
  serverWithoutRound();
  const online = fetch;
  vi.stubGlobal("fetch", (...[url, options]: Parameters<typeof fetch>) =>
    options?.method === "POST"
      ? Promise.reject(new TypeError("Failed to fetch"))
      : online(url, options),
  );
  expect(await saveResult(again("r1"))).toEqual({ how: "waiting", needsPin: false });
  expect(onDevice()).toContain("r1");
});

test("it's gone if the server refuses to start it, for example because the game was deleted", async () => {
  const sent = serverWithoutRound(NOT_FOUND);
  expect(await saveResult(again("r1"))).toEqual({ how: "refused" });
  expect(changes(sent)).toEqual([PUT("r1"), START]);
  expect(onDevice()).not.toContain("r1");
});

test("it's asked once more, not for ever", async () => {
  const sent = fakeServer({
    [PUT("r1")]: NOT_FOUND,
    [START]: { body: {} },
    "GET /api/me": inside(AINA),
  });
  expect(await saveResult(again("r1"))).toEqual({ how: "refused" });
  expect(changes(sent)).toEqual([PUT("r1"), START, PUT("r1")]);
});

test("another child on this device never starts it", async () => {
  const sent = fakeServer({ [PUT("r1")]: NOT_FOUND, "GET /api/me": inside(DANISH) });
  expect(await saveResult(again("r1"))).toEqual({ how: "waiting", needsPin: true });
  expect(changes(sent)).toEqual([PUT("r1")]);
});
