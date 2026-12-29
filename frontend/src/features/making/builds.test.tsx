import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AINA } from "../../test/family";
import {
  address,
  button,
  GAME,
  heading,
  later,
  LISTED,
  openMaking,
  promptBox,
  READY,
  TO_PICK,
} from "../../test/making";
import { LET_IN, me } from "../../test/server";

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const HERE = `/make#${AINA.id}`;
const BUILD = `${HERE}/b1`;
const SENTENCE = /^Make a .+ game for Aina at .+ level, played by .+$/;
const says = () => screen.getByRole("status").textContent;
const workshop = () => screen.getByTestId("workshop");
const steps = () =>
  within(screen.getByRole("list", { name: "What happens" }))
    .getAllByRole("listitem")
    .map((it) => `${it.getAttribute("aria-current") ? "now: " : ""}${it.textContent}`);
type Opened = ReturnType<typeof openMaking>;
async function make({ user }: Opened, words = "Eggs for tea") {
  await user.type(await promptBox(), words);
  await user.click(await button("Make this game"));
}
/** How often the page asked how a game is going */
const looks = ({ sent }: Opened) =>
  sent.filter(({ route }) => /^GET \/api\/builds\/(?!left$)/.test(route));
const NO_CONNECTION = () => {
  throw new Error("no connection");
};

test("the page says what's happening now, and shows the game when it's ready", async () => {
  const page = openMaking(HERE, [{ step: "writing" }, { step: "checking" }, READY]);
  await make(page);
  expect(await heading("Making a game for Aina")).toHaveFocus();
  expect(document.title).toBe("Making a game | Learnosaur");
  expect(await screen.findByText("Eggs for tea", { exact: false })).toBeVisible();
  // It has asked once by now, so writing goes on.
  expect(steps()).toEqual([
    "Reading what you asked for: done",
    "now: Writing the questions",
    "Checking every answer",
  ]);
  expect(says()).toBe("We write a few more questions than we need, and keep the good ones.");
  expect(workshop()).toHaveAttribute("data-step", "writing");
  await later();
  expect(steps()).toContain("now: Checking every answer");
  expect(workshop()).toHaveAttribute("data-step", "checking");
  await later();
  expect(await heading("Nests of ten is ready!")).toHaveFocus();
  const asked = looks(page).length;
  await later(20_000);
  expect(looks(page)).toHaveLength(asked);
});

test("questions that aren't good enough are written again, and the egg keeps its paint", async () => {
  openMaking(BUILD, [{ step: "writing" }, { step: "checking" }, { step: "writing" }]);
  await heading("Making a game for Aina");
  const paint = () => within(workshop()).getByTestId("egg").dataset.painted;
  expect(paint()).toBe("1");
  await later();
  expect(paint()).toBe("2");
  await later();
  expect(says()).toBe("Some questions weren't good enough, so we're writing new ones.");
  expect(paint()).toBe("2");
});

test("at home, the brightest thing leads to a new game, and a game on its way wears its subject's paint", async () => {
  const page = openMaking(HERE, [{ step: "writing" }]);
  await make(page);
  await heading("Making a game for Aina");
  await page.user.click(await button("Back to nests"));
  const egg = await screen.findByRole("link", { name: "Making your game…" });
  expect(screen.getByTestId("light")).toHaveAttribute("aria-hidden", "true");
  expect(within(egg).getByTestId("egg").dataset.painted).toBe("1");
  expect(screen.queryByTestId("golden-egg")).toBeNull();
});

test("a new game can be played, looked through, shared, and says what it practises", async () => {
  const { user } = openMaking(BUILD, [READY]);
  await heading("Nests of ten is ready!");
  expect(screen.getByRole("button", { name: "Put in Aina's nest" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "What it practises" })).toBeVisible();
  expect(screen.getByText(GAME.goals[0]?.words ?? "")).toBeVisible();
  await user.click(await button("Look through it"));
  expect(screen.getByRole("heading", { name: "Questions and answers" })).toHaveFocus();
  await user.click(await button("Play it"));
  expect(address()).toBe(`/game/play#${GAME.id}`);
});

test("the next game starts with an empty page", async () => {
  const page = openMaking(HERE, [READY]);
  await make(page);
  await heading("Nests of ten is ready!");
  await page.user.click(await button("Make another game"));
  expect(await heading(SENTENCE)).toHaveFocus();
  expect(await promptBox()).toHaveValue("");
  expect(address()).toBe(HERE);
});

test("loading the page again goes on with the same game", async () => {
  const first = openMaking(HERE, [{ step: "writing" }]);
  await make(first);
  await heading("Making a game for Aina");
  const there = address();
  first.unmount();
  const again = openMaking(there, [{ step: "checking" }, READY]);
  expect(await heading("Making a game for Aina")).toBeVisible();
  expect(screen.getByText("Eggs for tea", { exact: false })).toBeVisible();
  await later();
  expect(await heading("Nests of ten is ready!")).toBeVisible();
  expect(again.asks()).toEqual([]);
});

const REFUSED = {
  step: "refused",
  problem: "This isn't something children learn in Maths.",
  instead: "Practise this: adding prices in a shop.",
} as const;

test("a refusal says why, keeps every word, and offers other words", async () => {
  const page = openMaking(HERE, [REFUSED]);
  const { user, asks } = page;
  await user.click(await button("Medium"));
  await user.click(await button("Advanced"));
  await make(page, "Dragons");
  expect(await screen.findByRole("alert")).toHaveTextContent(REFUSED.problem);
  expect(await promptBox()).toHaveValue("Dragons");
  expect((await heading(SENTENCE)).textContent).toContain("Advanced");

  await user.click(await button("Use these words"));
  expect(await promptBox()).toHaveValue(REFUSED.instead);
  expect(screen.queryByRole("alert")).toBeNull();
  await user.click(await button("Make this game"));
  await later(100);
  expect(asks()).toHaveLength(2);
  expect(asks()[1]).toMatchObject({ prompt: REFUSED.instead, level: "advanced" });
  expect(asks()[1]?.id).not.toBe(asks()[0]?.id);
});

test("a refusal without other words has no button for them", async () => {
  openMaking(BUILD, [
    { step: "refused", problem: "Pick another kind of game, or let us pick one.", instead: null },
  ]);
  expect(await screen.findByRole("alert")).toHaveTextContent("Pick another kind of game");
  expect(screen.queryByRole("button", { name: "Use these words" })).toBeNull();
});

test("after a build that failed, the same words make another one", async () => {
  const page = openMaking(HERE, [
    { step: "failed", problem: "Something went wrong while we were making it." },
    { step: "writing" },
  ]);
  await make(page);
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong while");
  await page.user.click(await button("Make this game"));
  expect(await heading("Making a game for Aina")).toBeVisible();
  const [first, second] = page.asks();
  expect(second).toEqual({ ...first, id: second?.id });
  // The server would only say again that the first one failed.
  expect(second?.id).not.toBe(first?.id);
});

test("a parent who then picks other goals isn't told about the old game again", async () => {
  const page = openMaking(HERE, [{ step: "failed", problem: "It went wrong." }]);
  await make(page);
  await screen.findByRole("alert");
  await page.user.click(await button(/^Pick what to practise/));
  const [goal] = await screen.findAllByRole("checkbox");
  await page.user.click(goal as HTMLElement);
  await page.user.click(await button("Done"));
  await heading(SENTENCE);
  expect(await promptBox()).toHaveValue("Eggs for tea");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("without a connection the words stay, and trying again asks for the same game", async () => {
  const page = openMaking(HERE, [{}], { "POST /api/builds": [NO_CONNECTION, NO_CONNECTION] });
  await make(page);
  expect(await screen.findByRole("alert")).toHaveTextContent("We can't reach Learnosaur.");
  expect(await promptBox()).toHaveValue("Eggs for tea");
  await page.user.click(await button("Make this game"));
  expect(await screen.findByRole("alert")).toHaveTextContent("We can't reach Learnosaur.");
  expect(new Set(page.asks().map(({ id }) => id)).size).toBe(1);
});

test("a lost reply never makes two games, even if the words change in between", async () => {
  const page = openMaking(HERE, [{ step: "writing" }], { "POST /api/builds": NO_CONNECTION });
  await make(page);
  await screen.findByRole("alert");
  await page.user.type(await promptBox(), " and more");
  await page.user.click(await button("Make this game"));
  expect(await heading("Making a game for Aina")).toBeVisible();
  expect(page.asks()).toHaveLength(1);
  expect(address()).toBe(`${HERE}/${page.asks()[0]?.id ?? ""}`);
});

test("words changed after a lost reply are never lost, or shown as if they were asked for", async () => {
  const page = openMaking(HERE, [{ step: "writing" }, { step: "writing" }, READY], {
    "POST /api/builds": NO_CONNECTION,
  });
  await make(page);
  await screen.findByRole("alert");
  await page.user.type(await promptBox(), " and more");
  await page.user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(screen.queryByText(/Eggs for tea and more/)).toBeNull();
  await later();
  await heading("Nests of ten is ready!");
  await page.user.click(await button("Make another game"));
  expect(await promptBox()).toHaveValue("Eggs for tea and more");
});

test("if the first try never got there, the changed words are sent", async () => {
  const page = openMaking(HERE, [], {
    "POST /api/builds": NO_CONNECTION,
    "GET /api/builds/*": { status: 404, body: { detail: "We can't find that game." } },
  });
  await make(page);
  await screen.findByRole("alert");
  await page.user.type(await promptBox(), " and more");
  await page.user.click(await button("Make this game"));
  await screen.findByRole("alert");
  expect(page.asks().map(({ prompt }) => prompt)).toEqual([
    "Eggs for tea",
    "Eggs for tea and more",
  ]);
});

test("coming back to the empty page finds the game that's being made", async () => {
  const first = openMaking(HERE, [{ step: "writing" }]);
  await make(first);
  await heading("Making a game for Aina");
  first.unmount();
  const again = openMaking(HERE, [{ step: "checking" }]);
  expect(await heading("Making a game for Aina")).toBeVisible();
  expect(again.asks()).toEqual([]);
});

test("a game that never got to the server leaves the words to try again", async () => {
  const gone = { "GET /api/builds/*": { status: 404, body: { detail: "We can't find it." } } };
  const page = openMaking(HERE, [], gone);
  await make(page);
  expect(await heading(SENTENCE)).toBeVisible();
  expect(await promptBox()).toHaveValue("Eggs for tea");
  expect(screen.queryByText("We can't find it.")).toBeNull();
});

test("when the server says no, nothing is being made, and the home page knows", async () => {
  const page = openMaking("/parent", [], {
    "POST /api/builds": { status: 422, body: { detail: "Pick something from Year 3." } },
  });
  await page.user.click(await screen.findByRole("link", { name: "Make a game" }));
  await make(page);
  expect(await screen.findByRole("alert")).toHaveTextContent("Pick something from Year 3.");
  await page.user.click(await button("Back to nests"));
  expect(await screen.findByRole("link", { name: "Make a game" })).toBeVisible();
  expect(looks(page)).toEqual([]);
});

test("a prompt with only a name in it: the box says what's wrong, until they write", async () => {
  const detail = "Write what to practise. We always take your child's name out.";
  const page = openMaking(HERE, [], { "POST /api/builds": { status: 422, body: { detail } } });
  await make(page, "Aina");
  expect(await screen.findByRole("alert")).toHaveTextContent(detail);
  const box = await promptBox();
  expect(box).toHaveFocus();
  expect(box).toBeInvalid();
  expect(box).toHaveAccessibleDescription(new RegExp(detail));
  expect(box).toHaveValue("Aina");
  await page.user.type(box, " counts eggs");
  expect(box).toBeValid();
  expect(screen.queryByText(detail)).toBeNull();
});

test("if something else is wrong, the box isn't blamed for it", async () => {
  const refused = { detail: "Pick something from Year 3.", fields: ["goals"] };
  const page = openMaking(HERE, [], { "POST /api/builds": { status: 422, body: refused } });
  await make(page);
  expect(await screen.findByRole("alert")).toHaveTextContent("Pick something from Year 3.");
  expect(await promptBox()).toBeValid();
});

test("another family doesn't see a game that was asked for in this tab before", async () => {
  const first = openMaking(HERE, [{ step: "writing" }]);
  await make(first);
  await heading("Making a game for Aina");
  first.unmount();
  const other = openMaking("/parent", [], {
    "GET /api/children": { body: [{ ...AINA, id: "z9", nickname: "Zara" }] },
  });
  expect(await screen.findByRole("link", { name: "Make a game" })).toBeVisible();
  expect(looks(other)).toEqual([]);
});

test("pressing twice asks once", async () => {
  const page = openMaking(HERE);
  await page.user.type(await promptBox(), "Eggs");
  await page.user.dblClick(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(page.asks()).toHaveLength(1);
});

test("leaving while it's sent opens nothing, and the home page shows the game", async () => {
  let reply: (it: { status: number; body: unknown }) => void = () => undefined;
  const page = openMaking("/parent", [{ step: "writing" }], {
    "POST /api/builds": () => new Promise((resolve) => (reply = resolve)),
  });
  await page.user.click(await screen.findByRole("link", { name: "Make a game" }));
  await make(page);
  act(() => {
    window.history.back();
  });
  await heading("What will they play next?");
  await act(async () => {
    reply({ status: 201, body: { id: page.asks()[0]?.id, step: "reading" } });
    await vi.advanceTimersByTimeAsync(100);
  });
  expect(address()).toBe(`/parent#${AINA.id}`);
  expect(await screen.findByRole("link", { name: "Making your game…" })).toHaveAttribute(
    "href",
    `${HERE}/${page.asks()[0]?.id ?? ""}`,
  );
});

test("Back goes home while the game is made, and Make a game shows that game again", async () => {
  const page = openMaking("/parent", [{ step: "writing" }]);
  await page.user.click(await screen.findByRole("link", { name: "Make a game" }));
  await make(page);
  await heading("Making a game for Aina");
  act(() => {
    window.history.back();
  });
  await heading("What will they play next?");
  act(() => {
    window.history.forward();
  });
  expect(await heading("Making a game for Aina")).toBeVisible();
  expect(page.asks()).toHaveLength(1);
});

test("the game goes on while the internet doesn't, and the page says so", async () => {
  openMaking(BUILD, [], {
    "GET /api/builds/*": [
      { body: { id: "b1", step: "writing", game_id: null, problem: null, instead: null } },
      NO_CONNECTION,
      { body: { id: "b1", ...READY, problem: null, instead: null } },
    ],
  });
  await heading("Making a game for Aina");
  await later();
  expect(says()).toContain("We can't reach Learnosaur right now. Your game is still being made");
  await later();
  expect(await heading("Nests of ten is ready!")).toBeVisible();
});

test("a game that takes long says so", async () => {
  openMaking(BUILD, [{ step: "checking" }]);
  await heading("Making a game for Aina");
  expect(screen.getByText(/This takes about a minute/)).toBeVisible();
  await later(80_000);
  expect(screen.getByText(/This one takes a little longer. It's still going./)).toBeVisible();
});

test("a build that isn't theirs can't be found", async () => {
  openMaking(BUILD, [], {
    "GET /api/builds/*": { status: 404, body: { detail: "We can't find that game." } },
  });
  expect(await screen.findByText("We can't find that game.")).toBeVisible();
  expect(await button("Back to nests")).toBeVisible();
});

test("when the session ends, the page asks for the password and then goes on", async () => {
  const page = openMaking(HERE, [], {
    "GET /api/me": [me("parent"), me("device"), me("parent")],
    "GET /api/builds/*": [
      { status: 401, body: { detail: "Sign in first." } },
      { body: { id: "b1", step: "checking", game_id: null, problem: null, instead: null } },
    ],
    "POST /api/parent-session": LET_IN,
  });
  await make(page);
  await heading("Welcome back");
  await page.user.type(await screen.findByLabelText("Your password"), "dino-eggs-42");
  await page.user.click(await button("Open"));
  expect(await heading("Making a game for Aina")).toBeVisible();
  expect(screen.getByText("Eggs for tea", { exact: false })).toBeVisible();
});

const leftToday = (left: number, next_at: string | null) => ({
  "GET /api/builds/left": { body: { left, next_at } },
});

test("the page says how many games are left", async () => {
  openMaking(HERE, [], leftToday(1, null));
  expect(await screen.findByText("1 game left today")).toBeVisible();
});

test("with none left the page says when, keeps the words, and opens up again by itself", async () => {
  vi.setSystemTime(new Date(2026, 11, 28, 20, 0));
  const next = new Date(2026, 11, 29, 9, 20).toISOString();
  openMaking(HERE, [], {
    "GET /api/builds/left": [
      { body: { left: 0, next_at: next } },
      { body: { left: 1, next_at: null } },
    ],
  });
  expect(
    await screen.findByText(/^That's all for now\. You can make the next one tomorrow at 0?9:20/),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Make this game" })).toBeNull();
  expect(await promptBox()).toBeVisible();
  await later(13 * 3_600_000 + 21 * 60_000);
  expect(await button("Make this game")).toBeVisible();
});

test("the last game went somewhere else: the server says when, and nothing is lost", async () => {
  vi.setSystemTime(new Date(2026, 11, 28, 8, 0));
  const page = openMaking(HERE, [], {
    "POST /api/builds": {
      status: 429,
      body: { detail: "You've made 10 games in the last 24 hours." },
      headers: { "Retry-After": "4800" },
    },
  });
  await make(page);
  expect(await screen.findByText(/You can make the next one today at 0?9:20/)).toBeVisible();
  expect(await promptBox()).toHaveValue("Eggs for tea");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("if we can't find out how many are left, nobody is stopped", async () => {
  openMaking(HERE, [], { "GET /api/builds/left": NO_CONNECTION });
  expect(await button("Make this game")).toBeVisible();
  expect(screen.queryByText(/left today/)).toBeNull();
});

test("the home page shows how far the game is, and brings it when it's ready", async () => {
  const page = openMaking("/parent", [{ step: "writing" }, { step: "checking" }, READY], {
    // Once at the start, once when they come back, and once more when the game is there
    "GET /api/games": [{ body: [] }, { body: [] }, { body: [LISTED] }],
  });
  await page.user.click(await screen.findByRole("link", { name: "Make a game" }));
  await make(page);
  await heading("Making a game for Aina");
  await page.user.click(await button("Back to nests"));
  expect(await screen.findByRole("link", { name: "Making your game…" })).toBeVisible();
  await later();
  await later();
  const ready = await screen.findByRole("link", { name: "Your new game is ready!" });
  expect(await screen.findByRole("link", { name: /Nests of ten/ })).toBeVisible();
  await page.user.click(ready);
  await heading("Nests of ten is ready!");
  await page.user.click(await button("Back to nests"));
  // They've seen it, so the egg is empty again.
  expect(await screen.findByRole("link", { name: "Make a game" })).toBeVisible();
});

test("the home page says that a game didn't work, until they've seen why", async () => {
  const page = openMaking("/parent", [
    { step: "writing" },
    { step: "failed", problem: "It went wrong." },
  ]);
  await page.user.click(await screen.findByRole("link", { name: "Make a game" }));
  await make(page);
  await heading("Making a game for Aina");
  await page.user.click(await button("Back to nests"));
  await page.user.click(
    await screen.findByRole("link", { name: "We couldn't make your game. See why" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("It went wrong.");
  await page.user.click(await button("Back to nests"));
  await page.user.click(await screen.findByRole("link", { name: "Make a game" }));
  // What they wrote is still there.
  expect(await promptBox()).toHaveValue("Eggs for tea");
});

test("the goals someone picked are shown while the game is made", async () => {
  const page = openMaking(HERE);
  await page.user.click(await button(/^Pick what to practise/));
  const [goal] = await screen.findAllByRole("checkbox");
  await page.user.click(goal as HTMLElement);
  await page.user.click(await button("Done"));
  await page.user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(await screen.findByText(TO_PICK[0]?.words ?? "")).toBeVisible();
});
