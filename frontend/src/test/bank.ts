import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";
import { App } from "../App";
import type { SortContent } from "../features/games/content";
import { AINA, DANISH } from "./family";
import { fakeServer, me, offering, OFFERED } from "./server";

/** A ready-made game, as the server sends it */
export function bankGame(title: string, more: Partial<ReturnType<typeof plain>> = {}) {
  return { ...plain(title), ...more };
}
export type InBank = ReturnType<typeof bankGame>;
const plain = (title: string) => ({
  id: title.toLowerCase().replaceAll(/\W+/g, "-"),
  title,
  type: "sort",
  subject: "maths",
  year: 3,
  level: "easy",
  topic: "Fractions",
  questions: 10,
  goals: [{ code: "3Nf.01", words: "Halves and quarters of a shape." }],
  yours: null as string | null,
  good_now: false,
});
export const many = (count: number, more: Partial<InBank> = {}) =>
  Array.from({ length: count }, (_, i) => bankGame(`Game ${String(i + 1)}`, more));

export const CONTENT: SortContent = {
  type: "sort",
  groups: [
    { id: "even", label: "Even" },
    { id: "odd", label: "Odd" },
  ],
  items: Array.from({ length: 10 }, (_, i) => ({
    id: `q${String(i)}`,
    text: String(i + 1),
    group: i % 2 ? "even" : "odd",
    why: `${String(i + 1)} is what it is.`,
  })),
};

const EACH = 12;
type Routes = Parameters<typeof fakeServer>[0];
type Setup = {
  address?: string;
  games?: InBank[];
  family?: (typeof AINA)[];
  routes?: Routes;
};

/** The app at an address of the bank. The server finds games, and gives copies, as the real one. */
export function openBank({ address = "/bank", games = [], ...more }: Setup = {}) {
  const { family = [AINA, DANISH], routes = {} } = more;
  window.history.replaceState(null, "", address);
  let now = games;
  const mine = new Map<string, { id: string; shared_with: string[] }>();
  const last = () => sent.at(-1) ?? { route: "", body: undefined };
  const find = () => {
    const asked = new URL(last().route.split(" ")[1] ?? "", "http://x").searchParams;
    const words = asked.get("search")?.toLowerCase() ?? "";
    const found = now
      .filter(
        (it) =>
          (!asked.has("year") || String(it.year) === asked.get("year")) &&
          (!asked.has("subject") || it.subject === asked.get("subject")) &&
          (!asked.has("level") || it.level === asked.get("level")) &&
          `${it.title} ${it.topic}`.toLowerCase().includes(words),
      )
      .toSorted((a, b) => Number(b.good_now) - Number(a.good_now));
    const page = Number(asked.get("page") ?? 1);
    const pages = Math.max(1, Math.ceil(found.length / EACH));
    const onPage = found.slice((page - 1) * EACH, page * EACH);
    return { body: { games: onPage, page, pages, total: found.length } };
  };
  const copyOf = (it: InBank) => {
    const { child_ids } = last().body as { child_ids: string[] };
    const id = it.yours ?? `my-${it.id}`;
    const had = mine.get(id)?.shared_with ?? [];
    const { title, type, subject, year, level, goals } = it;
    const copy = { id, title, type, subject, year, level, goals, listen: false, content: CONTENT };
    const whole = { ...copy, shared_with: [...new Set([...had, ...child_ids])] };
    mine.set(id, whole);
    now = now.map((each) => (each.id === it.id ? { ...each, yours: id } : each));
    return { status: it.yours ? 200 : 201, body: whole };
  };
  const sent = fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: family },
    [OFFERED]: offering("maths", "english"),
    ...(Object.fromEntries(
      games.flatMap((game) => [
        [
          `GET /api/bank/${game.id}`,
          () => ({ body: { ...now.find(({ id }) => id === game.id), content: CONTENT } }),
        ],
        [
          `GET /api/bank/${game.id}/round`,
          { body: { ...game, listen: false, more: false, content: CONTENT } },
        ],
        [
          `POST /api/bank/${game.id}/copy`,
          () => copyOf(now.find((it) => it.id === game.id) ?? game),
        ],
        [`GET /api/games/my-${game.id}`, () => ({ body: mine.get(`my-${game.id}`) })],
        [
          `PUT /api/games/my-${game.id}/shares`,
          () => {
            const { child_ids } = last().body as { child_ids: string[] };
            const whole = {
              ...mine.get(`my-${game.id}`),
              id: `my-${game.id}`,
              shared_with: child_ids,
            };
            mine.set(whole.id, whole);
            return { body: whole };
          },
        ],
      ]),
    ) as Routes),
    "GET /api/bank?*": find,
    ...routes,
  });
  render(createElement(App));
  return {
    user: userEvent.setup(),
    sent,
    /** What was asked of the bank's list, one line each */
    asked: () =>
      sent
        .filter(({ route }) => route.startsWith("GET /api/bank?"))
        .map(({ route }) => decodeURIComponent(route.split("?")[1] ?? "")),
    saved: () =>
      sent
        .filter(({ route }) => !route.startsWith("GET"))
        .map(({ route, body }) => ({ route, body })),
  };
}
