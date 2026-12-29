import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { waiting } from "../../test/changing";
import { pass } from "../../test/clock";
import { AINA, DANISH } from "../../test/family";
import { point, type Pointer } from "../../test/fingers";
import { fakeServer, me } from "../../test/server";

/** Moving games between the shelves and the nests: dragged, or with the button below each egg. */

const game = (title: string, sharedWith: string[] = []) => ({
  ...{ id: title.toLowerCase().replaceAll(" ", "-"), title, type: "sort", subject: "maths" },
  ...{ year: 3, level: "easy", shared_with: sharedWith },
});
type Game = ReturnType<typeof game>;
/** In the same year as Aina, so nothing has to be asked. */
const SAME_YEAR = { ...DANISH, year: 3 };

/** jsdom has no layout. This is where each place is. The small nests of the bar are at the bottom. */
const PLACES: Record<string, DOMRect> = {
  [AINA.id]: new DOMRect(100, 100, 300, 200),
  both: new DOMRect(500, 100, 200, 200),
  [DANISH.id]: new DOMRect(800, 100, 300, 200),
  waiting: new DOMRect(0, 400, 1200, 300),
};
const BAR: Record<string, DOMRect> = {
  [AINA.id]: new DOMRect(0, 700, 100, 60),
  both: new DOMRect(150, 700, 100, 60),
  [DANISH.id]: new DOMRect(300, 700, 100, 60),
  waiting: new DOMRect(450, 700, 100, 60),
};
/** Where the page is: scrolled down this far */
let scrolled = 0;

beforeEach(() => {
  scrolled = 0;
  vi.stubGlobal("innerHeight", 768);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const place = this instanceof HTMLElement ? this.dataset.place : undefined;
    if (place === undefined) return new DOMRect(200, 450, 92, 120);
    if (this.closest("[data-nest-bar]")) return BAR[place] ?? new DOMRect();
    const { x, y, width, height } = PLACES[place] ?? new DOMRect();
    return new DOMRect(x, y - scrolled, width, height);
  });
});

type Routes = Parameters<typeof fakeServer>[0];
type Setup = { family?: (typeof AINA)[]; routes?: Routes };
function open(games: Game[], { family = [AINA, SAME_YEAR], routes = {} }: Setup = {}) {
  window.history.replaceState(null, "", "/parent");
  let now = games;
  const sent = fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: family },
    "GET /api/games": () => ({ body: now }),
    ...Object.fromEntries(
      games.map((it) => [
        `PUT /api/games/${it.id}/shares`,
        () => {
          const { child_ids } = sent.at(-1)?.body as { child_ids: string[] };
          now = now.map((each) => (each.id === it.id ? { ...each, shared_with: child_ids } : each));
          return { body: now.find(({ id }) => id === it.id) };
        },
      ]),
    ),
    ...routes,
  });
  render(<App />);
  return {
    user: userEvent.setup(),
    saved: () => sent.filter(({ route }) => route.startsWith("PUT")).map(({ body }) => body),
  };
}

const eggOf = (title: string) => screen.findByRole("link", { name: new RegExp(`^${title}`) });
async function eggInNest(name: RegExp) {
  const [egg] = within(await nest(name)).getAllByTestId("game-egg");
  if (!egg) throw new Error("That nest is empty");
  return egg;
}
const region = (name: string | RegExp) => screen.findByRole("region", { name });
const nest = (name: RegExp) => screen.findByRole("button", { name });
const says = (words: string) =>
  waitFor(() => {
    const said = screen.getAllByRole("status").map(({ textContent }) => textContent);
    expect(said.join("|")).toContain(words);
  });
const inTheAir = () => screen.queryByTestId("flying-egg");
const middle = (place: DOMRect | undefined) => ({
  x: (place?.x ?? 0) + (place?.width ?? 0) / 2,
  y: (place?.y ?? 0) + (place?.height ?? 0) / 2,
});
const NOWHERE = { x: 1250, y: 20 };

const START = { x: 240, y: 500 };
function pickUp(egg: Element, by: Pointer["by"] = "mouse") {
  point("pointerDown", egg, { by, ...START });
  if (by === "touch")
    act(() => {
      vi.advanceTimersByTime(300);
    });
  else point("pointerMove", egg, { by, x: START.x + 10, y: START.y });
}
const carryTo = (egg: Element, to: { x: number; y: number }, by?: Pointer["by"]) =>
  point("pointerMove", egg, { by, ...to });
async function letGo(egg: Element, at: { x: number; y: number }, by?: Pointer["by"]) {
  point("pointerUp", egg, { by, ...at });
  await pass(0);
}
/** All of it: pick it up, carry it there, let it go. */
async function drag(egg: Element, to: { x: number; y: number }, by: Pointer["by"] = "mouse") {
  pickUp(egg, by);
  carryTo(egg, to, by);
  await letGo(egg, to, by);
}

test("an egg dragged into a nest is shared with that child, and can be taken out again", async () => {
  const { user, saved } = open([game("Silly sums"), game("Dino steps")]);
  await drag(await eggOf("Silly sums"), middle(PLACES[AINA.id]));
  await says("Silly sums is in Aina's nest.");
  expect(saved()).toEqual([{ child_ids: [AINA.id], instead_of: [] }]);
  expect(await nest(/Aina.*Year 3, 1 game$/)).toBeVisible();
  expect(within(await region("Waiting for a nest")).queryByText("Silly sums")).toBeNull();
  // A drag never opens the game.
  expect(window.location.pathname).toBe("/parent");

  await user.click(screen.getByRole("button", { name: "Take it out again" }));
  await says("Silly sums is out of Aina's nest.");
  expect(saved()[1]).toEqual({ child_ids: [], instead_of: [AINA.id] });
  expect(within(await region("Waiting for a nest")).getByText("Silly sums")).toBeVisible();
});

test("while it's carried, its place is empty and the nests say what they're for", async () => {
  open([game("Silly sums")]);
  const egg = await eggOf("Silly sums");
  expect(inTheAir()).toBeNull();
  pickUp(egg);
  expect(inTheAir()).toBeInTheDocument();
  expect(within(egg).getByTestId("empty-place")).toBeInTheDocument();
  // Hidden, but still there: a finger's moves go to the picture it came down on.
  expect(within(egg).getByTestId("game-egg").parentElement).toHaveClass("invisible");
  expect(screen.getByText(/^Put in/, { selector: "[data-place=a1] *" })).toHaveTextContent(
    "Put in Aina's nest",
  );
  expect(screen.getByText("Put in both nests")).toBeInTheDocument();
  carryTo(egg, middle(PLACES[DANISH.id]));
  expect(document.querySelector("[data-place=d2]")).toHaveAttribute("data-target", "over");
  expect(document.querySelector("[data-place=a1]")).toHaveAttribute("data-target", "ready");
  await letGo(egg, NOWHERE);
  expect(screen.queryByText("Put in both nests")).toBeNull();
});

test("dropped anywhere else it goes back, and nothing is saved", async () => {
  const { saved } = open([game("Silly sums")]);
  const egg = await eggOf("Silly sums");
  await drag(egg, NOWHERE);
  expect(inTheAir()).toBeNull();
  expect(within(egg).getByTestId("game-egg")).toBeVisible();
  // The browser's click after a mouse is let go
  fireEvent.click(egg, { detail: 1 });
  expect(window.location.pathname).toBe("/parent");
  expect(saved()).toEqual([]);
});

test("Escape puts it back, also over a nest", async () => {
  const { saved } = open([game("Silly sums")]);
  const egg = await eggOf("Silly sums");
  pickUp(egg);
  carryTo(egg, middle(PLACES[AINA.id]));
  fireEvent.keyDown(document.body, { key: "Escape" });
  await letGo(egg, middle(PLACES[AINA.id]));
  expect(inTheAir()).toBeNull();
  expect(within(egg).getByTestId("game-egg")).toBeVisible();
  expect(saved()).toEqual([]);
});

test("a save that fails puts the egg back and says so", async () => {
  open([game("Silly sums")], {
    routes: {
      "PUT /api/games/silly-sums/shares": {
        status: 500,
        body: { detail: "Something went wrong." },
      },
    },
  });
  await drag(await eggOf("Silly sums"), middle(PLACES[AINA.id]));
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  expect(within(await region("Waiting for a nest")).getByText("Silly sums")).toBeVisible();
  expect(await nest(/^Aina.*Year 3$/)).toBeVisible();
});

test("one thing is saved at a time", async () => {
  let answer: (reply: { body: unknown }) => void = () => undefined;
  const { saved } = open([game("Silly sums"), game("Dino steps")], {
    routes: {
      "PUT /api/games/silly-sums/shares": () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    },
  });
  await drag(await eggOf("Silly sums"), middle(PLACES[AINA.id]));
  // It's shown there already, and the next one has to wait.
  expect(await nest(/Aina.*1 game$/)).toBeVisible();
  const next = await eggOf("Dino steps");
  await drag(next, middle(PLACES[AINA.id]));
  expect(inTheAir()).toBeNull();
  expect(saved()).toHaveLength(1);
  await act(async () => {
    answer({ body: game("Silly sums", [AINA.id]) });
    await vi.advanceTimersByTimeAsync(0);
  });
  await says("Silly sums is in Aina's nest.");
  await drag(next, middle(PLACES[AINA.id]));
  await says("Dino steps is in Aina's nest.");
  expect(saved()).toHaveLength(2);
});

test("both nests at once: the place between them", async () => {
  const { user, saved } = open([game("Silly sums")]);
  await drag(await eggOf("Silly sums"), middle(PLACES.both));
  await says("Silly sums is in both nests.");
  expect(saved()).toEqual([{ child_ids: [AINA.id, DANISH.id], instead_of: [] }]);
  await user.click(screen.getByRole("button", { name: "Take it out again" }));
  await says("Silly sums is out of both nests.");
});

test("children in different years: the parent hears it first, and the egg waits at home", async () => {
  const { user, saved } = open([game("Silly sums")], { family: [AINA, DANISH] });
  await drag(await eggOf("Silly sums"), middle(PLACES.both));
  const question = await screen.findByRole("group", { name: "Put it in both nests?" });
  expect(question).toHaveTextContent("Aina is in Year 3, and Danish is in Year 5.");
  expect(saved()).toEqual([]);
  expect(within(await region("Waiting for a nest")).getByText("Silly sums")).toBeVisible();
  await user.click(within(question).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("group", { name: "Put it in both nests?" })).toBeNull();
  expect(saved()).toEqual([]);

  await drag(await eggOf("Silly sums"), middle(PLACES.both));
  await user.click(await screen.findByRole("button", { name: "Put in both nests" }));
  await says("Silly sums is in both nests.");
  expect(saved()).toHaveLength(1);
});

test.each(["at once", "after a tap beside it"])(
  "Escape is a no to that question, %s",
  async (when) => {
    const { user, saved } = open([game("Silly sums")], { family: [AINA, DANISH] });
    await drag(await eggOf("Silly sums"), middle(PLACES.both));
    await screen.findByRole("group", { name: "Put it in both nests?" });
    if (when !== "at once") await user.click(document.body);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "Put it in both nests?" })).toBeNull();
    expect(saved()).toEqual([]);
  },
);

test("once they said yes, Escape waits like Cancel does", async () => {
  const reply = waiting<{ body: Game }>();
  const { user } = open([game("Silly sums")], {
    family: [AINA, DANISH],
    routes: { "PUT /api/games/silly-sums/shares": reply.reply },
  });
  await drag(await eggOf("Silly sums"), middle(PLACES.both));
  await user.click(await screen.findByRole("button", { name: "Put in both nests" }));
  await user.keyboard("{Escape}");
  expect(screen.getByRole("group", { name: "Put it in both nests?" })).toBeVisible();
  await reply.answer({ body: game("Silly sums", [AINA.id, DANISH.id]) });
  await says("Silly sums is in both nests.");
  expect(screen.queryByRole("group", { name: "Put it in both nests?" })).toBeNull();
});

test("a yes that couldn't be saved is said beside the question, once", async () => {
  const { user } = open([game("Silly sums")], {
    family: [AINA, DANISH],
    routes: {
      "PUT /api/games/silly-sums/shares": {
        status: 500,
        body: { detail: "Something went wrong." },
      },
    },
  });
  await drag(await eggOf("Silly sums"), middle(PLACES.both));
  await user.click(await screen.findByRole("button", { name: "Put in both nests" }));
  // They can try again, or leave it.
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Something went wrong.");
  expect(alert.closest("[data-held]")).toContainElement(
    screen.getByRole("group", { name: "Put it in both nests?" }),
  );
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a game dragged from one nest to the other moves, as the button under it says", async () => {
  const { user, saved } = open([game("Silly sums", [AINA.id])], { family: [AINA, DANISH] });
  await drag(await eggOf("Silly sums"), middle(PLACES[DANISH.id]));
  // It's in one nest all the time, so nobody asks about their years.
  await says("Silly sums is in Danish's nest, and out of Aina's.");
  expect(saved()).toEqual([{ child_ids: [DANISH.id], instead_of: [AINA.id] }]);
  await user.click(screen.getByRole("button", { name: "Put it back" }));
  await says("Silly sums is in Aina's nest, and out of Danish's.");
  expect(saved()[1]).toEqual({ child_ids: [AINA.id], instead_of: [DANISH.id] });
});

test("and it's in both after it's dropped between them", async () => {
  const { user, saved } = open([game("Silly sums", [AINA.id])]);
  await drag(await eggOf("Silly sums"), middle(PLACES.both));
  await says("Silly sums is in both nests.");
  expect(saved()).toEqual([{ child_ids: [AINA.id, DANISH.id], instead_of: [AINA.id] }]);
  // Undoing that leaves Aina's alone.
  await user.click(screen.getByRole("button", { name: "Take it out again" }));
  await says("Silly sums is out of Danish's nest.");
  expect(saved()[1]).toEqual({ child_ids: [AINA.id], instead_of: [AINA.id, DANISH.id] });
});

test("a game in both, dragged out of one nest into the other, stays only there", async () => {
  const { saved } = open([game("Silly sums", [AINA.id, DANISH.id])]);
  const egg = await eggInNest(/^Aina/);
  await drag(egg, middle(PLACES[AINA.id]));
  expect(saved()).toEqual([]);
  await drag(egg, middle(PLACES[DANISH.id]));
  await says("Silly sums is out of Aina's nest.");
  expect(saved()).toEqual([{ child_ids: [DANISH.id], instead_of: [AINA.id, DANISH.id] }]);
});

test("it can't be put where it is already", async () => {
  const { saved } = open([game("Silly sums", [AINA.id])]);
  const egg = await eggOf("Silly sums");
  pickUp(egg);
  await letGo(egg, middle(PLACES[AINA.id]));
  expect(saved()).toEqual([]);
});

test("dragged back to the waiting shelf, it's in no nest, and can be put back", async () => {
  const { user, saved } = open([game("Silly sums", [AINA.id, DANISH.id]), game("Dino steps")]);
  await drag(await eggOf("Silly sums"), middle(PLACES.waiting));
  await says("Silly sums is out of both nests.");
  expect(saved()).toEqual([{ child_ids: [], instead_of: [AINA.id, DANISH.id] }]);
  await user.click(screen.getByRole("button", { name: "Put it back" }));
  await says("Silly sums is in both nests.");
  expect(saved()[1]).toEqual({ child_ids: [AINA.id, DANISH.id], instead_of: [] });
});

test("an egg that lies in a nest can be taken from there", async () => {
  const { saved } = open([game("Silly sums", [DANISH.id])]);
  const egg = await eggInNest(/^Danish/);
  await drag(egg, middle(PLACES[AINA.id]));
  await says("Silly sums is in Aina's nest, and out of Danish's.");
  expect(saved()).toEqual([{ child_ids: [AINA.id], instead_of: [DANISH.id] }]);
});

test("the front of a nest lets the mouse through to the eggs behind it", async () => {
  open([game("Silly sums", [DANISH.id])]);
  await eggInNest(/^Danish/);
  const pictures = within(await nest(/^Danish/)).getAllByTestId("nest-front");
  expect(pictures.length).toBeGreaterThan(0);
  for (const front of pictures) expect(front).toHaveClass("pointer-events-none");
});

test("a finger holds an egg first. If the nests are off the screen, they come to the finger", async () => {
  scrolled = 300;
  const { saved } = open([game("Silly sums")]);
  const egg = await eggOf("Silly sums");
  // Moved at once, it scrolls the page.
  point("pointerDown", egg, START);
  carryTo(egg, { x: START.x, y: START.y - 60 });
  await pass(500);
  expect(inTheAir()).toBeNull();
  point("pointerCancel", egg, START);

  pickUp(egg, "touch");
  const bar = document.querySelector<HTMLElement>("[data-nest-bar]");
  if (!bar) throw new Error("There's no bar");
  const names = within(bar)
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);
  expect(names).toEqual(["Aina's nest", "Both nests", "Danish's nest"]);
  carryTo(egg, middle(BAR[DANISH.id]), "touch");
  await letGo(egg, middle(BAR[DANISH.id]), "touch");
  await says("Silly sums is in Danish's nest.");
  expect(saved()).toEqual([{ child_ids: [DANISH.id], instead_of: [] }]);
  expect(document.querySelector("[data-nest-bar]")).toBeNull();
});

test("while the nests are on the screen there's no bar", async () => {
  open([game("Silly sums")]);
  const egg = await eggOf("Silly sums");
  pickUp(egg);
  expect(document.querySelector("[data-nest-bar]")).toBeNull();
  await letGo(egg, NOWHERE);
});

const press = (title: string, says: string) =>
  screen.findByRole("button", { name: `${says}: ${title}` });

test("the button below an egg does the same, with the keyboard alone", async () => {
  const { user, saved } = open([game("Silly sums"), game("Dino steps")]);
  const button = await press("Silly sums", "Put in a nest");
  button.focus();
  await user.keyboard("{Enter}");
  const menu = screen.getByRole("menu", { name: "Put Silly sums in" });
  const names = within(menu)
    .getAllByRole("menuitem")
    .map(({ textContent }) => textContent);
  expect(names).toEqual(["Aina's nest", "Danish's nest", "Both nests"]);
  expect(within(menu).getByRole("menuitem", { name: "Aina's nest" })).toHaveFocus();
  await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}");
  expect(within(menu).getByRole("menuitem", { name: "Both nests" })).toHaveFocus();
  await user.keyboard("{Home}{ArrowDown}{Enter}");
  await says("Silly sums is in Danish's nest.");
  expect(saved()).toEqual([{ child_ids: [DANISH.id], instead_of: [] }]);
  // The button they pressed is gone, so the keyboard goes on from the news.
  await waitFor(() => {
    expect(document.activeElement).toHaveTextContent("Silly sums is in Danish's nest.");
  });
});

test("Escape, and a tap beside it, close the menu", async () => {
  const { user, saved } = open([game("Silly sums")]);
  const button = await press("Silly sums", "Put in a nest");
  await user.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).toBeNull();
  expect(button).toHaveFocus();
  await user.click(button);
  await user.click(screen.getByRole("heading", { level: 1 }));
  expect(screen.queryByRole("menu")).toBeNull();
  await user.click(button);
  await user.click(button);
  expect(screen.queryByRole("menu")).toBeNull();
  expect(saved()).toEqual([]);
});

/** Open the menu under a game that's in a nest, and say what it offers. */
async function openMove(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await press("Silly sums", "Move"));
  const menu = screen.getByRole("menu", { name: "Move Silly sums to" });
  return within(menu)
    .getAllByRole("menuitem")
    .map(({ textContent }) => textContent);
}
const choose = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getByRole("menuitem", { name }));

test("a game in one nest moves to the other one, into both, or out", async () => {
  const { user, saved } = open([game("Silly sums", [AINA.id])]);
  expect(await openMove(user)).toEqual(["Danish's nest", "Both nests", "Take it out"]);
  await choose(user, "Danish's nest");
  await says("Silly sums is in Danish's nest, and out of Aina's.");
  expect(saved()).toEqual([{ child_ids: [DANISH.id], instead_of: [AINA.id] }]);
  await user.click(screen.getByRole("button", { name: "Put it back" }));
  await says("Silly sums is in Aina's nest, and out of Danish's.");
  expect(saved()[1]).toEqual({ child_ids: [AINA.id], instead_of: [DANISH.id] });

  await openMove(user);
  await choose(user, "Take it out");
  await says("Silly sums is out of Aina's nest.");
  expect(saved()[2]).toEqual({ child_ids: [], instead_of: [AINA.id] });
});

test("a game in both nests stays in one of them, or goes", async () => {
  const { user, saved } = open([game("Silly sums", [AINA.id, DANISH.id])]);
  expect(await openMove(user)).toEqual(["Only Aina's nest", "Only Danish's nest", "Take it out"]);
  await choose(user, "Only Danish's nest");
  await says("Silly sums is out of Aina's nest.");
  expect(saved()).toEqual([{ child_ids: [DANISH.id], instead_of: [AINA.id, DANISH.id] }]);
});

test("moving to a child in another year asks nothing, but both nests do", async () => {
  const { user, saved } = open([game("Silly sums", [AINA.id])], { family: [AINA, DANISH] });
  await openMove(user);
  await choose(user, "Both nests");
  expect(await screen.findByRole("group", { name: "Put it in both nests?" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(await press("Silly sums", "Move")).toHaveFocus();
  await openMove(user);
  await choose(user, "Danish's nest");
  await says("Silly sums is in Danish's nest, and out of Aina's.");
  expect(saved()).toEqual([{ child_ids: [DANISH.id], instead_of: [AINA.id] }]);
});

test("an only child has one nest, so the button needs no menu", async () => {
  const { user, saved } = open([game("Silly sums")], { family: [AINA] });
  const button = await press("Silly sums", "Put in Aina's nest");
  // A flex box drops the space between two of its parts, so all the words are one part.
  expect(button.children).toHaveLength(1);
  expect(button).toHaveTextContent("Put in Aina's nest");
  await user.click(button);
  await says("Silly sums is in Aina's nest.");
  await user.click(await press("Silly sums", "Take it out"));
  await says("Silly sums is out of Aina's nest.");
  expect(saved()).toHaveLength(2);
});

test("without a child there's no nest to put anything in", async () => {
  open([game("Silly sums")], { family: [] });
  await eggOf("Silly sums");
  expect(screen.queryByRole("button", { name: /Silly sums/ })).toBeNull();
  expect(screen.queryByText(/Drag an egg/)).toBeNull();
});

test("the shelf says how it works, and says so when nothing waits", async () => {
  open([game("Silly sums")]);
  expect(
    await screen.findByText("Drag an egg into a nest, or tap it to look inside."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Hold an egg and drag it into a nest, or tap it to look inside."),
  ).toBeInTheDocument();
  await drag(await eggOf("Silly sums"), middle(PLACES[AINA.id]));
  await says("Silly sums is in Aina's nest.");
  expect(
    within(await region("Waiting for a nest")).getByText(/Every game is in a nest/),
  ).toBeVisible();
});

test("the news goes by itself, and as soon as something else is picked up", async () => {
  open([game("Silly sums"), game("Dino steps")]);
  await drag(await eggOf("Silly sums"), middle(PLACES[AINA.id]));
  await says("Silly sums is in Aina's nest.");
  await pass(15_000);
  expect(screen.queryByText(/is in Aina's nest/)).toBeNull();
  await drag(await eggOf("Dino steps"), middle(PLACES[AINA.id]));
  await says("Dino steps is in Aina's nest.");
  const egg = screen.getByRole("link", { name: /^Dino steps/ });
  pickUp(egg);
  expect(screen.queryByText(/is in Aina's nest/)).toBeNull();
  await letGo(egg, NOWHERE);
});

test("on a phone the news lies where a menu opens, so it makes way for one", async () => {
  const { user } = open([game("Silly sums"), game("Find the slip")]);
  await user.click(await screen.findByRole("button", { name: "Put in a nest: Silly sums" }));
  await choose(user, "Aina's nest");
  await says("Silly sums is in Aina's nest.");
  await user.click(screen.getByRole("button", { name: "Move: Silly sums" }));
  expect(screen.getByRole("menu")).toBeVisible();
  expect(screen.queryByText(/is in Aina's nest\./)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Take it out again" })).not.toBeInTheDocument();
  await choose(user, "Take it out");
  await says("Silly sums is out of Aina's nest.");
});

test("so does a question, and nothing is saved for it", async () => {
  const { user, saved } = open([game("Silly sums"), game("Find the slip")], {
    family: [AINA, DANISH],
  });
  await user.click(await press("Silly sums", "Put in a nest"));
  await choose(user, "Both nests");
  expect(screen.getByRole("group", { name: "Put it in both nests?" })).toBeVisible();
  await user.click(await press("Find the slip", "Put in a nest"));
  expect(screen.getByRole("menu", { name: "Put Find the slip in" })).toBeVisible();
  expect(screen.queryByRole("group", { name: "Put it in both nests?" })).toBeNull();
  expect(saved()).toEqual([]);
});
