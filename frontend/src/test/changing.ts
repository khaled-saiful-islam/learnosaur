import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";
import { App } from "../App";
import { contentOf, questionIn } from "../features/changing/question";
import type { GameContent, GameType } from "../features/games/content";
import type { OpenGame } from "../features/games/games";
import { AINA, DANISH } from "./family";
import { SAMPLES } from "./samples";
import { fakeServer, me } from "./server";

type Routes = Parameters<typeof fakeServer>[0];
type Item = Record<string, unknown> & { id: string };

/** A Year 3 game of this type, as its parent gets it. */
export function gameOf(type: GameType, part: Partial<OpenGame> = {}): OpenGame {
  const sample = SAMPLES.find(({ content, year }) => content.type === type && year === 3);
  if (!sample) throw new Error(`There's no ${type} game for Year 3`);
  return { ...sample, id: "g1", type, shared_with: [AINA.id], listen: false, ...part };
}
const itemsOf = (content: GameContent) =>
  (content.type === "match" ? content.pairs : content.items) as Item[];

/** The same game with other words in one question */
export function changed(game: OpenGame, id: string, part: object): OpenGame {
  const items = itemsOf(game.content).map((it) => (it.id === id ? { ...it, ...part } : it));
  const key = game.content.type === "match" ? "pairs" : "items";
  return { ...game, content: { ...game.content, [key]: items } };
}
/** The same game without one question */
export function without(game: OpenGame, id: string): OpenGame {
  const items = itemsOf(game.content).filter((it) => it.id !== id);
  const key = game.content.type === "match" ? "pairs" : "items";
  return { ...game, content: { ...game.content, [key]: items } };
}
export function itemIn({ content }: OpenGame, id: string) {
  const question = questionIn(content, id);
  if (!question) throw new Error(`There's no ${id}`);
  const [item] = itemsOf(contentOf(question));
  return item;
}

type Body = Item & { instead_of: Item };
/** The question alone, without what it takes the place of */
const questionOf = (body: Body) =>
  Object.fromEntries(Object.entries(body).filter(([name]) => name !== "instead_of")) as Item;
const LATE = "Someone changed this question a moment ago. Look again, then change it.";

/**
 * Opens the app for a parent, with one game on the server. A change is saved as the server would
 * do it, unless the test says what happens instead.
 */
export function openGame(address: string, game: OpenGame, routes: Routes = {}) {
  window.history.replaceState(null, "", address);
  const server = { game };
  const sent = fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [AINA, DANISH] },
    [`GET /api/games/${game.id}`]: () => ({ body: server.game }),
    [`PUT /api/games/${game.id}/items/*`]: () =>
      isLate() ? { status: 409, body: { detail: LATE } } : { body: save() },
    [`GET /api/games/${game.id}/round`]: () => ({ body: server.game }),
    [`DELETE /api/games/${game.id}/items/*`]: () => ({ body: remove() }),
    ...routes,
  });
  /** What the server does with a question that isn't needed */
  function remove() {
    const id = sent.at(-1)?.route.split("/").at(-1) ?? "";
    server.game = without(server.game, id);
    return server.game;
  }
  const bodies = () =>
    sent.filter(({ route }) => route.startsWith("PUT")).map(({ body }) => body as Body);
  const last = () => bodies().at(-1) as Body;
  /** The page saw another question than the one that's saved now. */
  const isLate = () =>
    JSON.stringify(last().instead_of) !== JSON.stringify(itemIn(server.game, last().id));
  /** What the server does when the question is right */
  function save() {
    const question = questionOf(last());
    server.game = changed(server.game, question.id, question);
    return server.game;
  }
  const { unmount } = render(createElement(App));
  return {
    user: userEvent.setup(),
    sent,
    save,
    remove,
    /** The questions that were deleted, by their ID */
    deleted: () =>
      sent
        .filter(({ route }) => route.startsWith("DELETE"))
        .map(({ route }) => route.split("/").at(-1)),
    /** Someone else changes it on their own device. */
    elsewhere: (id: string, part: object) => {
      server.game = changed(server.game, id, part);
    },
    /** Each question that was sent, and what it was to take the place of */
    saves: () => bodies().map(questionOf),
    insteadOf: () => bodies().map(({ instead_of }) => instead_of),
    unmount,
  };
}

export const box = (name: string | RegExp) => screen.findByRole("textbox", { name });
export const press = (name: string | RegExp) => screen.findByRole("button", { name });
export const title = (name: string | RegExp) => screen.findByRole("heading", { name, level: 1 });
/** One question in the list on the game's page */
export async function inTheList(words: string) {
  const list = await screen.findByRole("list", { name: "Questions and answers" });
  const line = within(list)
    .getAllByRole("listitem")
    .find((it) => it.textContent.startsWith(words));
  if (!line) throw new Error(`The list has no ${words}`);
  return within(line);
}
/** Someone comes back to the page, so it asks for the newest version. */
export const comeBack = () =>
  act(async () => {
    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();
  });

/** A reply that comes when the test wants it */
export function waiting<T>() {
  let answer: (reply: T) => void = () => undefined;
  const reply = new Promise<T>((resolve) => {
    answer = resolve;
  });
  const send = (it: T) =>
    act(async () => {
      answer(it);
      await Promise.resolve();
    });
  return { reply: () => reply, answer: send };
}
