import { vi } from "vitest";

type Reply = { status?: number; body?: unknown; headers?: Record<string, string> };
type Answer = Reply | (() => Reply | Promise<Reply>);

const surprises: string[] = [];

/** The app turns a failed request into a message on the screen, so check this after each test. */
export const takeSurprises = () => surprises.splice(0);

/** What one request asked for, in a form that's easy to compare. */
export type Sent = { route: string; body: unknown };

/** The question which subjects a parent can choose from, and which kinds of game each of them has */
export const OFFERED = "GET /api/syllabus";
export const EVERY_KIND = ["sort", "match", "order", "spot", "quick"];
export const offeringKinds = (kinds: Record<string, string[]>): Reply => ({
  body: { subjects: Object.keys(kinds), kinds },
});
/** These subjects, each with every kind of game */
export const offering = (...subjects: string[]): Reply =>
  offeringKinds(Object.fromEntries(subjects.map((subject) => [subject, EVERY_KIND])));
const USUAL: Record<string, Answer> = {
  "GET /api/games": { body: [] },
  [OFFERED]: offering("maths"),
};

/**
 * Stand in for the server. Give each route its answers in order; the last one repeats.
 * A route may end with "*", for an address that has a new ID each time.
 * A route that isn't listed fails the test, so nothing is called by accident. Only two have an
 * answer already, because so many pages ask: the parent has no games, and only Maths is offered.
 */
export function fakeServer(routes: Record<string, Answer | Answer[]>): Sent[] {
  const sent: Sent[] = [];
  const queues = new Map(
    Object.entries<Answer | Answer[]>({ ...USUAL, ...routes }).map(
      ([route, answers]) => [route, [answers].flat()] as const,
    ),
  );
  vi.stubGlobal("fetch", async (path: string, options: RequestInit = {}) => {
    const route = `${options.method ?? "GET"} ${path}`;
    const queue =
      queues.get(route) ??
      [...queues].find(([it]) => it.endsWith("*") && route.startsWith(it.slice(0, -1)))?.[1];
    const next = queue && queue.length > 1 ? queue.shift() : queue?.[0];
    if (!next) {
      surprises.push(route);
      throw new Error(`The test didn't expect ${route}`);
    }
    sent.push({
      route,
      body: typeof options.body === "string" ? (JSON.parse(options.body) as unknown) : undefined,
    });
    const { status = 200, body, headers = {} } = typeof next === "function" ? await next() : next;
    options.signal?.throwIfAborted();
    return body === undefined
      ? new Response(null, { status })
      : Response.json(body, { status, headers });
  });
  return sent;
}

/** The right password. The page gets its half of the parent's key. */
export const LET_IN = { body: { key: "our-half" } };
/** What the page has stored: its half of the key, or nothing. */
export const storedKey = () => /learnosaur_page=([^;]*)/.exec(document.cookie)?.[1];

export const me = (role: "guest" | "device" | "parent" | "child") => ({
  body: { role, child: null },
});
