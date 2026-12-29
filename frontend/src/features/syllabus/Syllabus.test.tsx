import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { pass } from "../../test/clock";
import { AINA, DANISH } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { fakeServer, LET_IN, me, OFFERED, offering, type Sent } from "../../test/server";
import { madeUp } from "../../test/syllabus";
import type { Syllabus } from "./syllabus";

const heading = (name: string | RegExp, level?: number) =>
  screen.findByRole("heading", { name, ...(level && { level }) });
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const link = (name: string | RegExp) => screen.findByRole("link", { name });
const years = () => screen.findByRole("navigation", { name: "Years" });
const year = async (name: string) => within(await years()).getByRole("link", { name });
const meadow = () => screen.findByRole("navigation", { name: "Tap a flower to find a topic" });
const listOf = (year: number, subject = "maths") =>
  `GET /api/syllabus/${subject}?year=${String(year)}`;
const subjects = async () => within(await screen.findByRole("navigation", { name: "Subjects" }));
const namesOfSubjects = async () =>
  (await subjects()).getAllByRole("link").map(({ textContent }) => textContent);

const YEAR_3 = madeUp(3);
const topicsIn = ({ areas }: Syllabus) => areas.flatMap(({ topics }) => topics);
const linesIn = (list: Syllabus) => topicsIn(list).flatMap(({ objectives }) => objectives);
/** How many things on this line are painted in that colour */
const painted = (line: Element, colour: "yolk" | "mark") =>
  line.querySelectorAll(`[fill="var(--color-${colour})"]`).length;
/** The code of the first line of a year. It's only there when that year's list is. */
const firstOf = (year: number) => linesIn(madeUp(year))[0]?.code ?? "";
const [LAST_TOPIC = { name: "", objectives: [] }] = topicsIn(YEAR_3).slice(-1);

const syllabus = (sent: Sent[]) =>
  sent.map(({ route }) => route).filter((route) => route.includes("syllabus"));
const NOT_READY = { status: 404, body: { detail: "The list for this subject isn't ready yet." } };

type Routes = Parameters<typeof fakeServer>[0];
function open(address = `/syllabus#${AINA.id}/maths`, routes: Routes = {}) {
  window.history.replaceState(null, "", address);
  const sent = fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [AINA, DANISH] },
    ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((each) => [listOf(each), { body: madeUp(each) }])),
    // It isn't known yet how it's going. The tests in `progress/` are about that.
    "GET /api/children/*": () => new Promise(() => undefined),
    ...routes,
  });
  render(<App />);
  return {
    user: userEvent.setup(),
    /** Not counting the question which other subjects there are */
    listsAsked: () => syllabus(sent).filter((route) => route !== OFFERED),
    subjectsAsked: () => syllabus(sent).filter((route) => route === OFFERED),
  };
}

let broughtTo: { part: string | null; how: unknown }[] = [];
let isWide = false;
beforeEach(() => {
  broughtTo = [];
  Element.prototype.scrollIntoView = function (this: Element, how) {
    broughtTo.push({ part: this.querySelector("h2, h3")?.textContent ?? null, how });
  };
  isWide = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("width") ? isWide : true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

test("a parent goes from a child's nest to what they learn this year, and back", async () => {
  const { user } = open("/parent");
  await user.click(await link("What Aina learns"));
  expect(await heading("What Aina learns in Maths", 1)).toHaveFocus();
  expect(window.location.pathname + window.location.hash).toBe(`/syllabus#${AINA.id}/maths`);
  expect(document.title).toBe("Maths, Year 3 | Learnosaur");
  expect(await screen.findByText(firstOf(3))).toBeVisible();
  await user.click(await button("Back to nests"));
  expect(await heading("What will they play next?")).toBeVisible();
});

test("each child's own name and year come with their list", async () => {
  const { user, listsAsked } = open("/parent");
  await user.click(await button(/Danish/));
  await user.click(await link("What Danish learns"));
  expect(await heading("What Danish learns in Maths", 1)).toBeVisible();
  expect(await screen.findByText(firstOf(5))).toBeVisible();
  expect(new Set(listsAsked())).toEqual(new Set([listOf(5)]));
});

test("every line is there in the server's order, under its area and topic, with its code", async () => {
  open();
  await screen.findByText(firstOf(3));
  const names = (level: number) =>
    screen.getAllByRole("heading", { level }).map(({ textContent }) => textContent);
  expect(names(2)).toEqual([
    "Tap a flower to find a topic",
    ...YEAR_3.areas.map(({ name }) => name),
  ]);
  expect(names(3)).toEqual(topicsIn(YEAR_3).map(({ name }) => name));
  for (const { name, objectives } of topicsIn(YEAR_3)) {
    const lines = within(screen.getByRole("region", { name })).getAllByRole("listitem");
    expect(lines.map(({ textContent }) => textContent)).toEqual(
      objectives.map(({ words, code, practice }) =>
        practice === "together"
          ? `${words} ${code}Do this one together`
          : `Make a game: ${words} ${code}`,
      ),
    );
  }
});

test("in two columns every topic is still there once, under its own area", async () => {
  isWide = true;
  open();
  await screen.findByText(firstOf(3));
  const names = screen.getAllByRole("heading", { level: 3 }).map(({ textContent }) => textContent);
  let from = 0;
  for (const { topics } of YEAR_3.areas) {
    const here = names.slice(from, from + topics.length);
    expect(here.toSorted()).toEqual(topics.map(({ name }) => name).toSorted());
    from += topics.length;
  }
  expect(names).toHaveLength(from);
});

test("only what a game can't practise says to do it together", async () => {
  open();
  await screen.findByText(firstOf(3));
  const together = linesIn(YEAR_3).filter(({ practice }) => practice === "together");
  expect(together.length).toBeGreaterThan(0);
  expect(screen.getAllByText("Do this one together")).toHaveLength(together.length);
  expect(screen.getByText(/Two yellow leaves/)).toBeVisible();
});

test("each line has the leaves of what it is: one green, or two yellow", async () => {
  open();
  await screen.findByText(firstOf(3));
  for (const { code, practice } of linesIn(YEAR_3)) {
    const line = screen.getByText(code).closest("li");
    if (!line) throw new Error(`${code} isn't in a list`);
    const stem = line.firstElementChild ?? line;
    expect({ yellow: painted(stem, "yolk"), green: painted(stem, "mark") }, code).toEqual(
      practice === "together" ? { yellow: 2, green: 0 } : { yellow: 0, green: 1 },
    );
  }
});

test("a parent reads what the codes are, before the first one", async () => {
  open();
  const first = await screen.findByText(firstOf(3));
  const explained = screen.getByText(/Made-up Primary's own number/);
  expect(explained.compareDocumentPosition(first)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(explained).toHaveTextContent(firstOf(3));
});

test("yellow leaves aren't explained where there are none", async () => {
  const areas = YEAR_3.areas.map((area) => ({
    ...area,
    topics: area.topics.map((topic) => ({
      ...topic,
      objectives: topic.objectives.map((it) => ({ ...it, practice: "game" })),
    })),
  }));
  open(undefined, { [listOf(3)]: { body: { ...YEAR_3, areas } } });
  await screen.findByText(firstOf(3));
  expect(screen.queryByText(/Two yellow leaves/)).not.toBeInTheDocument();
});

test("the edition and the server's notice are at the end, word for word", async () => {
  open();
  expect(await screen.findByText(YEAR_3.notice)).toBeVisible();
  expect(screen.getByText(`${YEAR_3.curriculum}, ${YEAR_3.edition}`)).toBeVisible();
});

test("without progress, a flower has one petal for each line of its topic", async () => {
  open(undefined, { "GET /api/children/*": { status: 500, body: {} } });
  expect(await screen.findByText("Each petal is one thing to learn.")).toBeVisible();
  const flowers = within(within(await meadow()).getByRole("list")).getAllByRole("button");
  expect(flowers.map(({ textContent }) => textContent)).toEqual(
    topicsIn(YEAR_3).map(({ name }) => name),
  );
  expect(flowers.map((flower) => flower.querySelectorAll("[data-petal]").length)).toEqual(
    topicsIn(YEAR_3).map(({ objectives }) => objectives.length),
  );
});

test.each([false, true])(
  "a flower brings the parent to its topic, and there's a way back up (wide: %s)",
  async (wide) => {
    isWide = wide;
    const { user } = open();
    for (const { name } of topicsIn(YEAR_3)) {
      await user.click(within(await meadow()).getByRole("button", { name }));
      expect(await heading(name, 3)).toHaveFocus();
      // Someone who asked for less movement isn't scrolled past everything.
      expect(broughtTo.at(-1)).toEqual({ part: name, how: { behavior: "auto" } });
    }
    const ways = screen.getAllByRole("button", { name: "All topics" });
    expect(ways).toHaveLength(YEAR_3.areas.length);
    for (const up of ways) {
      await user.click(up);
      expect(await heading("Tap a flower to find a topic")).toHaveFocus();
      expect(broughtTo.at(-1)?.part).toBe("Tap a flower to find a topic");
    }
  },
);

test("another year is named clearly, and Back still leads to the nests", async () => {
  const { user } = open("/parent");
  await user.click(await link("What Aina learns"));
  expect(await year("Year 3")).toHaveAttribute("aria-current", "page");
  await user.click(await year("Year 5"));
  expect(await heading("What Year 5 learns in Maths", 1)).toHaveFocus();
  expect(screen.getByRole("main")).toHaveTextContent("Aina is in Year 3.");
  expect(await year("Year 5")).toHaveAttribute("aria-current", "page");
  expect(await year("Year 3")).not.toHaveAttribute("aria-current");
  expect(await screen.findByText(firstOf(5))).toBeVisible();
  expect(screen.queryByText(firstOf(3))).not.toBeInTheDocument();

  await user.click(await year("Year 1"));
  expect(await screen.findByText(firstOf(1))).toBeVisible();
  act(() => {
    window.history.back();
  });
  expect(await heading("What will they play next?")).toBeVisible();
});

test("the button back works after looking at another year", async () => {
  const { user } = open("/parent");
  await user.click(await link("What Aina learns"));
  await user.click(await year("Year 5"));
  await user.click(await button("Back to nests"));
  expect(await heading("What will they play next?")).toBeVisible();
});

test("the address keeps the year, so a reload opens the same list", async () => {
  const { user } = open();
  await user.click(await year("Year 6"));
  expect(window.location.hash).toBe(`#${AINA.id}/maths/6`);
  await user.click(await year("Year 3"));
  expect(window.location.hash).toBe(`#${AINA.id}/maths`);
});

test("an address with a year opens that year, and asks for no other", async () => {
  const { listsAsked } = open(`/syllabus#${AINA.id}/maths/6`);
  expect(await heading("What Year 6 learns in Maths", 1)).toBeVisible();
  expect(await screen.findByText(firstOf(6))).toBeVisible();
  expect(listsAsked()).toEqual([listOf(6)]);
});

test("a year that doesn't exist opens the child's own", async () => {
  open(`/syllabus#${AINA.id}/maths/9`);
  expect(await heading("What Aina learns in Maths", 1)).toBeVisible();
  expect(await screen.findByText(firstOf(3))).toBeVisible();
});

test.each([
  ["a child who isn't in this family", "#somebody/maths"],
  ["a subject that doesn't exist", `#${AINA.id}/toString`],
  ["nothing at all", ""],
])("an address with %s leads to the nests", async (_, step) => {
  const { listsAsked, subjectsAsked } = open(`/syllabus${step}`);
  expect(await heading("What will they play next?")).toBeVisible();
  expect([...listsAsked(), ...subjectsAsked()]).toEqual([]);
});

test("a slow list never comes in under another year's name", async () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const { user } = open(undefined, {
    [listOf(5)]: async () => {
      await held;
      return { body: madeUp(5) };
    },
  });
  await screen.findByText(firstOf(3));
  await user.click(await year("Year 5"));
  expect(await screen.findByText("Opening…")).toBeInTheDocument();
  expect(screen.queryByText(firstOf(3))).not.toBeInTheDocument();
  await user.click(await year("Year 2"));
  expect(await screen.findByText(firstOf(2))).toBeVisible();
  release();
  await pass(20);
  expect(screen.getByText(firstOf(2))).toBeVisible();
  expect(screen.queryByText(firstOf(5))).not.toBeInTheDocument();
});

const noInternet = () => {
  throw new TypeError("Failed to fetch");
};

test("without internet the parent can try again, or look at another year", async () => {
  const { user } = open(undefined, { [listOf(3)]: [noInternet, { body: YEAR_3 }] });
  expect(await screen.findByRole("alert")).toHaveTextContent("We can't reach Learnosaur.");
  expect(await heading("What Aina learns in Maths", 1)).toBeVisible();
  expect(await years()).toBeVisible();
  await user.click(await button("Try again"));
  expect(await screen.findByText(firstOf(3))).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  // The button they pressed is gone, so they go on from the list.
  expect(await heading("Tap a flower to find a topic")).toHaveFocus();
});

test("a list that comes by itself takes nobody away from where they are", async () => {
  const { user } = open(undefined, { [listOf(3)]: [noInternet, { body: YEAR_3 }] });
  await screen.findByRole("alert");
  (await year("Year 3")).focus();
  lookAgain();
  expect(await screen.findByText(firstOf(3))).toBeVisible();
  expect(await year("Year 3")).toHaveFocus();
  await user.tab();
  expect(await year("Year 4")).toHaveFocus();
});

test("trying again without luck keeps the button in hand", async () => {
  const { user } = open(undefined, { [listOf(3)]: [noInternet, noInternet, { body: YEAR_3 }] });
  await user.click(await button("Try again"));
  await waitFor(async () => {
    expect(await button("Try again")).toHaveFocus();
  });
  await user.keyboard("{Enter}");
  expect(await heading("Tap a flower to find a topic")).toHaveFocus();
});

test("a list that's open stays when the internet goes", async () => {
  const { listsAsked } = open(undefined, { [listOf(3)]: [{ body: YEAR_3 }, noInternet] });
  await screen.findByText(firstOf(3));
  lookAgain();
  await waitFor(() => {
    expect(listsAsked()).toHaveLength(2);
  });
  await pass(20);
  expect(screen.getByText(firstOf(3))).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("without the family's names the whole page can be tried again", async () => {
  const { user } = open(undefined, {
    "GET /api/children": [{ status: 500, body: {} }, { body: [AINA] }],
  });
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(await button("Back to nests")).toBeVisible();
  await user.click(await button("Try again"));
  expect(await screen.findByText(firstOf(3))).toBeVisible();
});

test("a list that isn't ready is no alarm: the server says so, in its own words", async () => {
  const notReady = "The list for English isn't ready yet.";
  open(`/syllabus#${AINA.id}/english`, {
    "GET /api/syllabus/english?year=3": { status: 404, body: { detail: notReady } },
  });
  expect(await heading("What Aina learns in English", 1)).toBeVisible();
  expect(await screen.findByText(notReady)).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  // Asking again now would only say the same.
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  expect(await button("Back to nests")).toBeVisible();
});

test("a year with nothing in it says so", async () => {
  open(undefined, { [listOf(3)]: { body: { ...YEAR_3, areas: [] } } });
  expect(await screen.findByText("Nothing is on the list for Year 3.")).toBeVisible();
  expect(screen.queryByText(/Tap a flower/)).not.toBeInTheDocument();
  expect(screen.getByText(YEAR_3.notice)).toBeVisible();
});

test("signed out meanwhile: the page closes", async () => {
  open(undefined, {
    "GET /api/me": [me("parent"), me("guest")],
    "GET /api/device/children": { body: [] },
    "GET /api/children": [{ body: [AINA] }, { status: 401, body: { detail: "Sign in first." } }],
    [listOf(3)]: [{ body: YEAR_3 }, { status: 401, body: { detail: "Sign in first." } }],
  });
  await screen.findByText(firstOf(3));
  lookAgain();
  expect(await heading("Welcome back")).toBeVisible();
  expect(screen.queryByText(firstOf(3))).not.toBeInTheDocument();
});

test.each(["child", "device"] as const)(
  "a %s sees no list, only a place for the parent's password. Then it opens here",
  async (role) => {
    const { user, listsAsked, subjectsAsked } = open(undefined, {
      "GET /api/me": me(role),
      "POST /api/parent-session": LET_IN,
    });
    const password = await screen.findByLabelText("Your password");
    expect(screen.queryByText(/Aina/)).not.toBeInTheDocument();
    expect([...listsAsked(), ...subjectsAsked()]).toEqual([]);
    await user.type(password, "dino-eggs-42");
    await user.click(await button("Open"));
    expect(await screen.findByText(firstOf(3))).toBeVisible();
  },
);

test("a guest is asked to sign in", async () => {
  const { listsAsked, subjectsAsked } = open(undefined, {
    "GET /api/me": me("guest"),
    "GET /api/device/children": { body: [] },
  });
  expect(await heading("Welcome back")).toBeVisible();
  expect([...listsAsked(), ...subjectsAsked()]).toEqual([]);
});

test("the keyboard reaches everything: years, flowers, then the way back up", async () => {
  const { user } = open();
  await screen.findByText(firstOf(3));
  (await heading("What Aina learns in Maths", 1)).focus();
  await user.tab();
  expect(await link("Year 1")).toHaveFocus();
  await user.tab();
  await user.keyboard("{Enter}");
  expect(await heading("What Year 2 learns in Maths", 1)).toHaveFocus();
  await screen.findByText(firstOf(2));
  for (let i = 0; i < 7; i++) await user.tab();
  const [first] = within(await meadow()).getAllByRole("button");
  expect(first).toHaveFocus();
  within(await meadow())
    .getByRole("button", { name: LAST_TOPIC.name })
    .focus();
  await user.keyboard("{Enter}");
  expect(await heading(LAST_TOPIC.name, 3)).toHaveFocus();
  await user.tab();
  expect(screen.getAllByRole("button", { name: "All topics" }).at(-1)).toHaveFocus();
});

/** English is offered too. */
const WITH_ENGLISH = {
  [OFFERED]: offering("maths", "english"),
  [listOf(3, "english")]: { body: madeUp(3, "english") },
  [listOf(5, "english")]: { body: madeUp(5, "english") },
};

test("with more than one subject, each is one tap away, and it stays in the same year", async () => {
  const { user, listsAsked, subjectsAsked } = open(undefined, WITH_ENGLISH);
  expect(await namesOfSubjects()).toEqual(["Maths", "English"]);
  expect((await subjects()).getByRole("link", { name: "Maths" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const before = window.history.length;
  await user.click((await subjects()).getByRole("link", { name: "English" }));
  expect(await heading("What Aina learns in English", 1)).toHaveFocus();
  expect(await screen.findByText(firstOf(3))).toBeVisible();
  expect(listsAsked().at(-1)).toBe(listOf(3, "english"));
  expect(window.location.hash).toBe(`#${AINA.id}/english`);
  expect(document.title).toBe("English, Year 3 | Learnosaur");
  // It's still the same page: Back leaves it.
  expect(window.history.length).toBe(before);

  await user.click(await year("Year 5"));
  expect(await heading("What Year 5 learns in English", 1)).toBeVisible();
  await user.click((await subjects()).getByRole("link", { name: "Maths" }));
  expect(await heading("What Year 5 learns in Maths", 1)).toBeVisible();
  expect(window.location.hash).toBe(`#${AINA.id}/maths/5`);
  // One question is enough, and no list is asked for that nobody looks at.
  expect(subjectsAsked()).toHaveLength(1);
  expect(listsAsked()).toEqual([listOf(3), listOf(3, "english"), listOf(5, "english"), listOf(5)]);
});

test("a subject this page doesn't know yet is left out", async () => {
  open(undefined, { ...WITH_ENGLISH, [OFFERED]: offering("maths", "music", "english") });
  expect(await namesOfSubjects()).toEqual(["Maths", "English"]);
});

test("with one subject there's nothing to choose, so nothing is there", async () => {
  open();
  await screen.findByText(firstOf(3));
  expect(screen.queryByRole("navigation", { name: "Subjects" })).toBeNull();
});

test("the page opens when it knows the subjects, so nothing moves from under a finger", async () => {
  let answer: () => void = () => undefined;
  open(undefined, {
    ...WITH_ENGLISH,
    [OFFERED]: () =>
      new Promise((resolve) => {
        answer = () => {
          resolve(offering("maths", "english"));
        };
      }),
  });
  await pass(20);
  expect(screen.queryByRole("navigation", { name: "Years" })).toBeNull();
  answer();
  expect(await subjects()).toBeDefined();
  expect(await years()).toBeVisible();
});

test("a subject whose list isn't ready shows no years, and the way to the others", async () => {
  const { user } = open(`/syllabus#${AINA.id}/science`, {
    ...WITH_ENGLISH,
    [listOf(3, "science")]: NOT_READY,
  });
  expect(await screen.findByText(NOT_READY.body.detail)).toBeVisible();
  expect(await namesOfSubjects()).toEqual(["Maths", "English"]);
  expect(screen.queryByRole("navigation", { name: "Years" })).toBeNull();
  expect(screen.queryByText(/Look at any year/)).toBeNull();
  await user.click((await subjects()).getByRole("link", { name: "Maths" }));
  expect(await screen.findByText(firstOf(3))).toBeVisible();
  expect(await years()).toBeVisible();
});

test("a subject that's taken away while its list is open: the page says so, and leads on", async () => {
  const { user } = open(`/syllabus#${AINA.id}/english`, {
    [OFFERED]: [offering("maths", "english"), offering("maths")],
    [listOf(3, "english")]: [{ body: madeUp(3, "english") }, NOT_READY],
  });
  expect(await screen.findByText(firstOf(3))).toBeVisible();
  lookAgain();
  expect(await screen.findByText(NOT_READY.body.detail)).toBeVisible();
  // Only one is left, and it's another one, so it's still something to choose.
  await waitFor(async () => {
    expect(await namesOfSubjects()).toEqual(["Maths"]);
  });
  expect(screen.queryByRole("navigation", { name: "Years" })).toBeNull();
  await user.click((await subjects()).getByRole("link", { name: "Maths" }));
  expect(await heading("What Aina learns in Maths", 1)).toBeVisible();
  expect(await screen.findByText(firstOf(3))).toBeVisible();
  expect(screen.queryByRole("navigation", { name: "Subjects" })).toBeNull();
});

test.each([
  ["without internet", noInternet],
  ["with trouble at the server", { status: 500, body: {} }],
  ["with a server that's older than this page", { status: 404, body: { detail: "Not Found" } }],
])("%s this subject opens, and the others come later", async (_, trouble) => {
  open(undefined, { ...WITH_ENGLISH, [OFFERED]: [trouble, offering("maths", "english")] });
  expect(await screen.findByText(firstOf(3))).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("navigation", { name: "Subjects" })).toBeNull();
  lookAgain();
  expect(await namesOfSubjects()).toEqual(["Maths", "English"]);
});

test("the subjects stay when the internet goes", async () => {
  open(undefined, { ...WITH_ENGLISH, [OFFERED]: [offering("maths", "english"), noInternet] });
  expect(await namesOfSubjects()).toEqual(["Maths", "English"]);
  lookAgain();
  await pass(20);
  expect(await namesOfSubjects()).toEqual(["Maths", "English"]);
});
