import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { pass } from "../../test/clock";
import { AINA, DANISH } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { fakeServer, LET_IN, me, OFFERED, offering, type Sent } from "../../test/server";
import { madeUp } from "../../test/syllabus";
import { goalIn, openTopic, screenIs, topicButton, topicList, topicsIn } from "../../test/topics";
import type { Objective, Syllabus } from "./syllabus";

const heading = (name: string | RegExp, level?: number) =>
  screen.findByRole("heading", { name, ...(level && { level }) });
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const link = (name: string | RegExp) => screen.findByRole("link", { name });
const years = () => screen.findByRole("navigation", { name: "Years" });
const year = async (name: string) => within(await years()).getByRole("link", { name });
const listOf = (year: number, subject = "maths") =>
  `GET /api/syllabus/${subject}?year=${String(year)}`;
const subjects = async () => within(await screen.findByRole("navigation", { name: "Subjects" }));
const namesOfSubjects = async () =>
  (await subjects()).getAllByRole("link").map(({ textContent }) => textContent);

const YEAR_3 = madeUp(3);
const linesIn = (list: Syllabus) => topicsIn(list).flatMap(({ objectives }) => objectives);
const isTogether = ({ practice }: Objective) => practice === "together";
const isForGames = (it: Objective) => !isTogether(it);
/** The code of the first goal of a year. It's only there when that year's list is. */
const firstOf = (year: number) => linesIn(madeUp(year)).find(isForGames)?.code ?? "";
const [FIRST_TOPIC, SECOND_TOPIC] = topicsIn(YEAR_3);
const [LAST_TOPIC] = topicsIn(YEAR_3).slice(-1);
if (!FIRST_TOPIC || !SECOND_TOPIC || !LAST_TOPIC) throw new Error("Too few topics");
const nameOf = (one: Element) => one.querySelector("[data-name]")?.textContent;

const syllabus = (sent: Sent[]) =>
  sent.map(({ route }) => route).filter((route) => route.includes("syllabus"));
const NOT_READY = { status: 404, body: { detail: "The list for this subject isn't ready yet." } };
const NO_MARKS = { "GET /api/children/*": { status: 500, body: {} } };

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

let broughtTo: (string | null)[] = [];
beforeEach(() => {
  broughtTo = [];
  Element.prototype.scrollIntoView = function (this: Element) {
    broughtTo.push(this.textContent);
  };
  vi.stubGlobal("scrollBy", () => undefined);
  screenIs("wide", { still: true });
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

/** What the lines of an open topic say: first what a game can practise, then what it can't */
const linesOf = ({ objectives }: { objectives: Objective[] }) => [
  ...objectives.filter(isForGames).map(({ words, code }) => `${words} ${code} Make a game`),
  ...objectives.filter(isTogether).map(({ words, code }) => `${words} ${code}`),
];

test.each(["wide", "narrow"] as const)(
  "every topic is there in the server's order, under its area, and opens with all its goals (%s)",
  async (size) => {
    screenIs(size, { still: true });
    const { user } = open();
    const list = await topicList();
    const areas = within(list).getAllByRole("heading", { level: 2 });
    expect(areas.map(({ textContent }) => textContent)).toEqual(
      YEAR_3.areas.map(({ name }) => name),
    );
    const topicsOf = (area: Element) =>
      [...(area.nextElementSibling?.querySelectorAll("button") ?? [])].map(nameOf);
    expect(areas.map(topicsOf)).toEqual(
      YEAR_3.areas.map(({ topics }) => topics.map(({ name }) => name)),
    );
    for (const topic of topicsIn(YEAR_3)) {
      const opens = await topicButton(topic.name);
      if (opens.ariaCurrent !== "true") await user.click(opens);
      await pass(600);
      const region = screen.getByRole("region", { name: topic.name });
      expect(screen.getAllByRole("region")).toEqual([region]);
      const lines = within(region).getAllByRole("listitem");
      expect(lines.map(({ textContent }) => textContent.replaceAll(/\s+/g, " "))).toEqual(
        linesOf(topic),
      );
      // Read aloud without its line, each button still says which goal it's for.
      expect(
        within(region)
          .queryAllByRole("link")
          .map((it) => it.ariaLabel),
      ).toEqual(topic.objectives.filter(isForGames).map(({ words }) => `Make a game: ${words}`));
    }
  },
);

test("what a game can't practise stands under its own heading, which says so once", async () => {
  const { user } = open();
  const mixed = topicsIn(YEAR_3).find(
    ({ objectives }) => objectives.some(isTogether) && objectives.some(isForGames),
  );
  await user.click(await topicButton(mixed?.name ?? ""));
  const apart = within(await openTopic());
  const title = apart.getByRole("heading", { name: "Do these together" });
  expect(apart.getAllByText(/no game can help/i)).toHaveLength(1);
  for (const { code, practice } of mixed?.objectives ?? []) {
    const after = title.compareDocumentPosition(apart.getByText(code));
    expect(after, code).toBe(
      practice === "together" ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING,
    );
  }
});

test("where a game can practise everything, nothing says to do it together", async () => {
  const { user } = open();
  const [all] = topicsIn(YEAR_3).filter(({ objectives }) => objectives.every(isForGames));
  await user.click(await topicButton(all?.name ?? ""));
  expect(await heading(all?.name ?? "")).toBeVisible();
  expect(screen.queryByText(/together/i)).not.toBeInTheDocument();
});

test("a topic that's only for doing together says so, and has no other list", async () => {
  const { user } = open();
  const [all] = topicsIn(YEAR_3).filter(({ objectives }) => objectives.every(isTogether));
  await user.click(await topicButton(all?.name ?? ""));
  const apart = within(await openTopic());
  expect(apart.getByRole("heading", { name: "Do these together" })).toBeVisible();
  expect(apart.getAllByRole("list")).toHaveLength(1);
  expect(apart.queryByRole("link")).not.toBeInTheDocument();
});

test("what the codes are is said once, below everything, with one of them", async () => {
  open();
  const first = await screen.findByText(firstOf(3));
  const explained = screen.getByText(/Made-up Primary's own number/);
  expect(first.compareDocumentPosition(explained)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(explained).toHaveTextContent(linesIn(YEAR_3)[0]?.code ?? "nothing");
});

test("the edition and the server's notice are at the end, word for word", async () => {
  open();
  expect(await screen.findByText(YEAR_3.notice)).toBeVisible();
  expect(screen.getByText(`${YEAR_3.curriculum}, ${YEAR_3.edition}`)).toBeVisible();
});

test("without progress, a flower has one petal for each goal of its topic", async () => {
  open(undefined, NO_MARKS);
  expect(await screen.findByText(/petal/)).toBeVisible();
  const flowers = within(await topicList()).getAllByRole("button");
  expect(flowers.map(({ textContent }) => textContent)).toEqual(
    topicsIn(YEAR_3).map(({ name }) => name),
  );
  expect(flowers.map((flower) => flower.querySelectorAll("[data-petal]").length)).toEqual(
    topicsIn(YEAR_3).map(({ objectives }) => objectives.length),
  );
});

test("beside each other, a topic opens on the right and the parent goes on from its name", async () => {
  const { user } = open(undefined, NO_MARKS);
  // One is always open.
  expect(await heading(FIRST_TOPIC.name)).toBeVisible();
  expect(await topicButton(FIRST_TOPIC.name)).toHaveAttribute("aria-current", "true");
  for (const { name } of topicsIn(YEAR_3).toReversed()) {
    await user.click(await topicButton(name));
    expect(await heading(name)).toHaveFocus();
    const current = within(await topicList())
      .getAllByRole("button")
      .filter((one) => one.ariaCurrent === "true");
    expect(current).toEqual([await topicButton(name)]);
  }
  // It's all on the screen, so the page stays where it is.
  expect(broughtTo).toEqual([]);
  // Someone who opens what's open already means to go there.
  (await topicButton(FIRST_TOPIC.name)).focus();
  await user.keyboard("{Enter}");
  expect(await heading(FIRST_TOPIC.name)).toHaveFocus();
});

test("a topic whose name would be off the screen is brought into sight", async () => {
  const { user } = open(undefined, NO_MARKS);
  await heading(FIRST_TOPIC.name);
  vi.spyOn(HTMLHeadingElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, -300, 200, 30),
  );
  await user.click(await topicButton(LAST_TOPIC.name));
  expect(broughtTo).toHaveLength(1);
  expect(broughtTo[0]).toContain(LAST_TOPIC.name);
});

test("on a phone nothing is open at first. A topic opens in its place, one at a time", async () => {
  screenIs("narrow", { still: true });
  const { user } = open(undefined, NO_MARKS);
  const [first, second] = [
    await topicButton(FIRST_TOPIC.name),
    await topicButton(SECOND_TOPIC.name),
  ];
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
  expect(first).toHaveAttribute("aria-expanded", "false");
  await user.click(first);
  expect(first).toHaveAttribute("aria-expanded", "true");
  // The finger and the keyboard stay on the name, and the goals come right after it.
  expect(first).toHaveFocus();
  expect(first.closest("li")).toContainElement(await openTopic());
  await user.tab();
  expect(within(await openTopic()).getAllByRole("link")[0]).toHaveFocus();
  await user.click(second);
  expect(first).toHaveAttribute("aria-expanded", "false");
  expect(second.closest("li")).toContainElement(await openTopic());
  await pass(600);
  await user.click(second);
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
});

test("on a phone a double tap opens a topic, and doesn't close it again", async () => {
  screenIs("narrow", { still: true });
  const { user } = open(undefined, NO_MARKS);
  await user.dblClick(await topicButton(SECOND_TOPIC.name));
  expect(await topicButton(SECOND_TOPIC.name)).toHaveAttribute("aria-expanded", "true");
});

test("on a phone the name stays under the finger when the topic above it closes", async () => {
  screenIs("narrow", { still: true });
  const moved: number[] = [];
  vi.stubGlobal("scrollBy", (_: number, down: number) => moved.push(down));
  const { user } = open(undefined, NO_MARKS);
  const [first, second] = [
    await topicButton(FIRST_TOPIC.name),
    await topicButton(SECOND_TOPIC.name),
  ];
  await user.click(first);
  // The open topic above it takes 1000 px. Without those, its own place is above the screen, and
  // its name is only held at the top.
  const place = second.closest("li");
  if (!place) throw new Error("It isn't in a list");
  const top = () => (first.ariaExpanded === "true" ? 700 : -300);
  place.getBoundingClientRect = () => new DOMRect(0, top());
  second.getBoundingClientRect = () => new DOMRect(0, Math.max(0, top()));
  moved.length = 0;
  await user.click(second);
  expect(moved[0]).toBe(-1000);
});

test("on a phone a topic that closes leaves its name where it was held", async () => {
  screenIs("narrow", { still: true });
  const moved: number[] = [];
  vi.stubGlobal("scrollBy", (_: number, down: number) => moved.push(down));
  const { user } = open(undefined, NO_MARKS);
  const name = await topicButton(SECOND_TOPIC.name);
  await user.click(name);
  await pass(600);
  const place = name.closest("li");
  if (!place) throw new Error("It isn't in a list");
  // They've read 500 px of it.
  place.getBoundingClientRect = () => new DOMRect(0, -500);
  name.getBoundingClientRect = () => new DOMRect(0, name.ariaExpanded === "true" ? 0 : -500);
  moved.length = 0;
  await user.click(name);
  expect(name.ariaExpanded).toBe("false");
  expect(moved[0]).toBe(-500);
});

test.each(["wide", "narrow"] as const)(
  "an address with a goal opens its topic, and they go on from that goal (%s)",
  async (size) => {
    screenIs(size, { still: true });
    const goal = LAST_TOPIC.objectives.find(isForGames);
    open(`/syllabus#${AINA.id}/maths/3/${goal?.code ?? ""}`);
    expect(await screen.findByRole("region", { name: LAST_TOPIC.name })).toBeVisible();
    expect(await link(`Make a game: ${goal?.words ?? ""}`)).toHaveFocus();
  },
);

test("an address with a goal that doesn't exist opens as usual", async () => {
  open(`/syllabus#${AINA.id}/maths/3/9Zz.99`);
  expect(await heading(FIRST_TOPIC.name)).toBeVisible();
  expect(await heading("What Aina learns in Maths", 1)).toHaveFocus();
});

test("another year is named clearly, and Back still leads to the nests", async () => {
  const { user } = open("/parent");
  await user.click(await link("What Aina learns"));
  expect(await year("Year 3")).toHaveAttribute("aria-current", "page");
  await user.click(await year("Year 5"));
  expect(await heading("What Year 5 learns in Maths", 1)).toHaveFocus();
  expect(await screen.findByText(/Games are always for/)).toHaveTextContent(
    "Games are always for Aina's own year, Year 3.",
  );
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
  expect(await topicList()).toHaveFocus();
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
  expect(await topicList()).toHaveFocus();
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
  expect(screen.queryByLabelText("Topics")).not.toBeInTheDocument();
  expect(screen.queryByText(/own number/)).not.toBeInTheDocument();
  expect(screen.getByText(YEAR_3.notice)).toBeVisible();
});

test("signed out meanwhile: the page closes", async () => {
  open(undefined, {
    "GET /api/me": [me("parent"), me("guest")],
    "GET /api/children": [{ body: [AINA] }, { status: 401, body: { detail: "Sign in first." } }],
    [listOf(3)]: [{ body: YEAR_3 }, { status: 401, body: { detail: "Sign in first." } }],
  });
  await screen.findByText(firstOf(3));
  lookAgain();
  expect(await heading("Sign in")).toBeVisible();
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
  });
  expect(await heading("Sign in")).toBeVisible();
  expect([...listsAsked(), ...subjectsAsked()]).toEqual([]);
});

test("the keyboard reaches everything: years, topics, then the goals of the open one", async () => {
  const { user } = open(undefined, NO_MARKS);
  await screen.findByText(firstOf(3));
  (await heading("What Aina learns in Maths", 1)).focus();
  await user.tab();
  expect(await link("Year 1")).toHaveFocus();
  await user.tab();
  await user.keyboard("{Enter}");
  expect(await heading("What Year 2 learns in Maths", 1)).toHaveFocus();
  await screen.findByText(firstOf(2));
  await user.click(await year("Year 3"));
  await screen.findByText(firstOf(3));
  (await year("Year 6")).focus();
  await user.tab();
  expect(await button("Try again")).toHaveFocus();
  await user.tab();
  expect(await topicButton(FIRST_TOPIC.name)).toHaveFocus();
  (await topicButton(LAST_TOPIC.name)).focus();
  await user.keyboard("{Enter}");
  expect(await heading(LAST_TOPIC.name)).toHaveFocus();
  await user.tab();
  expect(await link(`Make a game: ${LAST_TOPIC.objectives[0]?.words ?? ""}`)).toHaveFocus();
});

test("another year opens with its own first topic", async () => {
  const { user } = open(undefined, NO_MARKS);
  await user.click(await topicButton(LAST_TOPIC.name));
  await user.click(await year("Year 5"));
  await screen.findByText(firstOf(5));
  expect(await topicButton(FIRST_TOPIC.name)).toHaveAttribute("aria-current", "true");
  await goalIn(madeUp(5), topicsIn(madeUp(5)).at(-1)?.objectives[0]?.code ?? "", user);
  expect(await heading(LAST_TOPIC.name)).toBeVisible();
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
  expect(screen.queryByText(/doing well|practising|practised/i)).toBeNull();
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
