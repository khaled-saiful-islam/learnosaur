import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";
import { vi } from "vitest";
import { App } from "../App";
import type { Build } from "../features/making/builds";
import { AINA, DANISH } from "./family";
import { SAMPLES } from "./samples";
import { fakeServer, me, type Sent } from "./server";
import { madeUp } from "./syllabus";

type Routes = Parameters<typeof fakeServer>[0];
type State = Partial<Omit<Build, "id">>;

const [SAMPLE] = SAMPLES;
if (!SAMPLE) throw new Error("There are no samples");
export const LINES = madeUp(3)
  .areas.flatMap(({ topics }) => topics)
  .flatMap(({ objectives }) => objectives);
export const TO_PICK = LINES.filter(({ practice }) => practice === "game");
export const TOGETHER = LINES.filter(({ practice }) => practice === "together");

/** The game that comes out of every build here */
export const GAME = {
  ...SAMPLE,
  id: "g7",
  type: SAMPLE.content.type,
  title: "Nests of ten",
  year: 3,
  shared_with: [],
  listen: false,
  prompt: "Rounding, with eggs",
  goals: TO_PICK.slice(0, 1).map(({ code, words }) => ({ code, words })),
};
/** The same game in a list, where its questions and goals are left out */
export const LISTED = { ...GAME, content: undefined, prompt: undefined, goals: undefined };

const stateOf = (id: string, state: State): Build => ({
  id,
  step: "reading",
  game_id: null,
  problem: null,
  instead: null,
  ...state,
});
export const READY = { step: "ready", game_id: GAME.id } as const;

/**
 * Opens the app for a parent, with a server that makes games. Each look at a build says the next
 * of `states`, and the last one stays.
 */
export function openMaking(address: string, states: State[] = [{}], routes: Routes = {}) {
  window.history.replaceState(null, "", address);
  const looks = states.map((state) => () => ({
    body: stateOf((sent.at(-1)?.route ?? "").split("/").at(-1) ?? "", state),
  }));
  const sent: Sent[] = fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [AINA, DANISH] },
    "GET /api/children/*": { body: { goals: [] } },
    "GET /api/syllabus/maths?year=3": { body: madeUp(3) },
    "GET /api/syllabus/maths?year=5": { body: madeUp(5) },
    "GET /api/builds/left": { body: { left: 7, next_at: "2099-01-01T09:20:00Z" } },
    "POST /api/builds": () => ({
      status: 201,
      body: stateOf((sent.at(-1)?.body as { id: string }).id, {}),
    }),
    "GET /api/builds/*": looks,
    [`GET /api/games/${GAME.id}`]: { body: GAME },
    [`GET /api/games/${GAME.id}/round`]: { body: GAME },
    ...routes,
  });
  const { unmount } = render(createElement(App));
  return {
    user: userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) }),
    sent,
    /** What was asked for, each time */
    asks: () =>
      sent.filter(({ route }) => route === "POST /api/builds").map(({ body }) => body as Ask),
    unmount,
  };
}
type Ask = { id: string; goals: string[]; prompt: string };

/** Let the page wait, and ask again. */
export const later = (ms = 1_500) => act(() => vi.advanceTimersByTimeAsync(ms));
export const address = () => window.location.pathname + window.location.hash;
export const heading = (name: string | RegExp) => screen.findByRole("heading", { name, level: 1 });
export const button = (name: string | RegExp) => screen.findByRole("button", { name });
export const promptBox = () => screen.findByLabelText("What should it be about?");
