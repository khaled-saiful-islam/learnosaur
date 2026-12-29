import { screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { AINA } from "../../test/family";
import { address, button, heading, later, openMaking, promptBox, TO_PICK } from "../../test/making";
import { me, OFFERED, offering } from "../../test/server";
import { madeUp } from "../../test/syllabus";
import { makeFor } from "./address";

/** Ideas for a game: another one each time, one step back, and never in anyone's way (MAKE-3). */
beforeEach(() => {
  sessionStorage.clear();
});

const HERE = makeFor(AINA.id);
const [FIRST, SECOND, THIRD] = TO_PICK;
if (!FIRST || !SECOND || !THIRD) throw new Error("Too few goals");
const OWN = "My own eggs";
const BAKER = { prompt: "A baker counts trays. Practise tens.", goals: [FIRST.code] };
const TRAIN = { prompt: "A night train stops twice. Practise halves.", goals: [SECOND.code] };
const ASK = "Suggest an idea";
const ANOTHER = "Another idea";
const BEFORE = "The one before";
const NEWER = "The newer one";
const PUT_BACK = "Put my own words back";
const THINKING = "Thinking of a game…";
const TWO = { "POST /api/prompts": [{ body: BAKER }, { body: TRAIN }] };

type Routes = Parameters<typeof openMaking>[2];
type Page = ReturnType<typeof openMaking>;
const open = (routes: Routes = TWO) =>
  openMaking(HERE, undefined, {
    [OFFERED]: offering("maths", "english"),
    "GET /api/syllabus/english?year=3": { body: madeUp(3, "english") },
    ...routes,
  });
const queryButton = (name: string) => screen.queryByRole("button", { name });
const word = async (name: string) =>
  within(await heading(/game for .+ at .+ level/)).getByRole("button", { name });
const isPicked = ({ words }: { words: string }) => queryButton(`Take off: ${words}`) !== null;
const asked = ({ sent }: Page) =>
  sent.filter(({ route }) => route === "POST /api/prompts").map(({ body }) => body);

/** Press it, and wait until the idea is there. Sooner than this, it would be a double tap. */
async function press({ user }: Page, name: string) {
  await later(600);
  await user.click(await button(name));
  await later(0);
}
async function pick({ user }: Page, { code }: { code: string }) {
  await user.click(await button(/^(Pick|Change) what/));
  await user.click(await screen.findByRole("checkbox", { name: new RegExp(code) }));
  await user.click(await button("Done"));
}
async function choose({ user }: Page, from: string, to: string) {
  await later(600);
  await user.click(await word(from));
  await user.click(await screen.findByRole("button", { name: to }));
  await word(to);
}

/** An idea that's on its way until the test lets it arrive */
function onItsWay(idea = BAKER) {
  let arrive: () => void = () => undefined;
  const routes = {
    "POST /api/prompts": () =>
      new Promise<{ body: unknown }>((resolve) => {
        arrive = () => {
          resolve({ body: idea });
        };
      }),
  };
  return {
    routes,
    arrive: async () => {
      arrive();
      await later(0);
    },
  };
}

test("the button offers another idea as long as they haven't changed ours", async () => {
  const page = open();
  expect(queryButton(ANOTHER)).toBeNull();
  await press(page, ASK);
  expect(await promptBox()).toHaveValue(BAKER.prompt);
  expect(await button(ANOTHER)).toBeVisible();
  expect(queryButton(ASK)).toBeNull();
  await page.user.type(await promptBox(), " Easy ones first.");
  expect(await button(ASK)).toBeVisible();
  expect(queryButton(ANOTHER)).toBeNull();
});

test("another idea can be about another goal, because the first one was our choice", async () => {
  const page = open();
  await press(page, ASK);
  expect(isPicked(FIRST)).toBe(true);
  await press(page, ANOTHER);
  expect(asked(page)).toMatchObject([{ goals: [] }, { goals: [] }]);
  expect([isPicked(FIRST), isPicked(SECOND)]).toEqual([false, true]);
});

test("the egg that thinks has the colours of its subject", async () => {
  const page = open(onItsWay().routes);
  await choose(page, "Maths", "English");
  await press(page, ASK);
  const egg = screen.getByText(THINKING).closest("[role=status]");
  expect(egg?.querySelector("[data-picture]")).toHaveAttribute("data-picture", "letters");
});

test("the goals they picked stay for every idea", async () => {
  const page = open({ "POST /api/prompts": { body: { ...BAKER, goals: [THIRD.code] } } });
  await page.user.type(await promptBox(), OWN);
  await pick(page, THIRD);
  await press(page, ASK);
  await press(page, ANOTHER);
  expect(asked(page)).toMatchObject([{ goals: [THIRD.code] }, { goals: [THIRD.code] }]);
  await press(page, PUT_BACK);
  expect(isPicked(THIRD)).toBe(true);
});

test("a goal they pick beside ours makes all of them theirs", async () => {
  const page = open();
  await press(page, ASK);
  await pick(page, THIRD);
  await press(page, ANOTHER);
  expect(asked(page).at(-1)).toMatchObject({ goals: [FIRST.code, THIRD.code] });
});

test("their own words come back without the goal we chose for our idea", async () => {
  const page = open();
  await page.user.type(await promptBox(), OWN);
  await press(page, ASK);
  expect(isPicked(FIRST)).toBe(true);
  await press(page, PUT_BACK);
  expect(await promptBox()).toHaveValue(OWN);
  expect(isPicked(FIRST)).toBe(false);
});

test("one step back to the idea before, and forward again", async () => {
  const page = open();
  await page.user.type(await promptBox(), OWN);
  await press(page, ASK);
  expect(queryButton(BEFORE)).toBeNull();
  await press(page, ANOTHER);
  await press(page, BEFORE);
  expect(await promptBox()).toHaveValue(BAKER.prompt);
  expect([isPicked(FIRST), isPicked(SECOND)]).toEqual([true, false]);
  expect(await button(ANOTHER)).toBeVisible();
  expect(queryButton(BEFORE)).toBeNull();
  await press(page, NEWER);
  expect(await promptBox()).toHaveValue(TRAIN.prompt);
  expect([isPicked(FIRST), isPicked(SECOND)]).toEqual([false, true]);
  // And their own words are still there too.
  await press(page, PUT_BACK);
  expect(await promptBox()).toHaveValue(OWN);
  expect([queryButton(BEFORE), queryButton(NEWER)]).toEqual([null, null]);
});

test("what they changed in an idea isn't lost by a step back", async () => {
  const page = open();
  await press(page, ASK);
  await press(page, ANOTHER);
  await page.user.type(await promptBox(), " Easy ones first.");
  await press(page, BEFORE);
  expect(await promptBox()).toHaveValue(BAKER.prompt);
  await press(page, PUT_BACK);
  expect(await promptBox()).toHaveValue(`${TRAIN.prompt} Easy ones first.`);
});

test("the step back is still there after loading the page again, but not in another subject", async () => {
  const first = open();
  await press(first, ASK);
  await press(first, ANOTHER);
  first.unmount();
  const page = open();
  expect(await button(BEFORE)).toBeVisible();
  expect(screen.getByText("You can change anything in it.")).toBeVisible();
  await choose(page, "Maths", "English");
  expect(queryButton(BEFORE)).toBeNull();
  expect(await promptBox()).toHaveValue("");
});

test("while it's thinking, the box shows an egg, and a second press asks nothing", async () => {
  const { routes, arrive } = onItsWay();
  const page = open(routes);
  await press(page, ASK);
  const status = screen.getByText(THINKING).closest<HTMLElement>("[role=status]");
  if (!status) throw new Error("Nobody hears that it's thinking");
  expect(within(status).getByTestId("egg")).toBeVisible();
  expect(within(status).queryByText(/What you wrote/)).toBeNull();
  expect(await promptBox()).toHaveAttribute("readonly");
  expect(await button(ASK)).toHaveAttribute("aria-disabled", "true");
  await press(page, ASK);
  expect(asked(page)).toHaveLength(1);
  await arrive();
  expect(await promptBox()).toHaveValue(BAKER.prompt);
  expect(await promptBox()).not.toHaveAttribute("readonly");
  expect(screen.queryByText(THINKING)).toBeNull();
});

test("while another one is on its way, nothing is said about the words that aren't in sight", async () => {
  const note = () => screen.queryByText("You can change anything in it.");
  const page = open({
    "POST /api/prompts": [{ body: BAKER }, onItsWay().routes["POST /api/prompts"]],
  });
  await page.user.type(await promptBox(), OWN);
  await press(page, ASK);
  expect(note()).toBeVisible();
  await press(page, ANOTHER);
  expect(screen.getByText(THINKING)).toBeVisible();
  expect([note(), queryButton(PUT_BACK), queryButton(BEFORE)]).toEqual([null, null, null]);
});

test("the egg gets its paint bit by bit, but stands still for who asked for that", async () => {
  const painted = () => screen.getByTestId("egg").getAttribute("data-painted");
  const still = open(onItsWay().routes);
  await press(still, ASK);
  const before = painted();
  await later(3_000);
  expect(painted()).toBe(before);
  still.unmount();

  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  await press(open(onItsWay().routes), ASK);
  const seen = new Set<string | null>();
  for (let i = 0; i < 12; i += 1) {
    seen.add(painted());
    await later(500);
  }
  expect([...seen].toSorted()).toEqual(["0", "1", "2", "3"]);
});

test("it says that their own words are kept meanwhile", async () => {
  const { routes, arrive } = onItsWay();
  const page = open(routes);
  await page.user.type(await promptBox(), OWN);
  await press(page, ASK);
  expect(screen.getByText("What you wrote is kept.")).toBeVisible();
  expect(queryButton(PUT_BACK)).toBeNull();
  await arrive();
  await press(page, PUT_BACK);
  expect(await promptBox()).toHaveValue(OWN);
});

test.each<[string, (page: Page) => Promise<unknown>]>([
  ["choose another subject", (page) => choose(page, "Maths", "English")],
  ["choose another level", (page) => choose(page, "Medium", "Easy")],
  ["pick a goal", (page) => pick(page, THIRD)],
  [
    "leave and come back",
    async ({ user }) => {
      await user.click(await button("Back to nests"));
      await user.click(await screen.findByRole("link", { name: "Make a game" }));
    },
  ],
])("an idea that comes after they %s changes nothing", async (_, act) => {
  const { routes, arrive } = onItsWay();
  const page = open(routes);
  await page.user.type(await promptBox(), OWN);
  await press(page, ASK);
  await act(page);
  expect(await promptBox()).toHaveValue(OWN);
  expect(screen.queryByText(THINKING)).toBeNull();
  await arrive();
  expect(await promptBox()).toHaveValue(OWN);
  expect(isPicked(FIRST)).toBe(false);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("there and back to the same choice: the old idea stays away, and they can ask again", async () => {
  const { routes, arrive } = onItsWay();
  const page = open(routes);
  await press(page, ASK);
  await choose(page, "Medium", "Easy");
  await choose(page, "Easy", "Medium");
  expect(screen.queryByText(THINKING)).toBeNull();
  await press(page, ASK);
  expect(asked(page)).toHaveLength(2);
  await arrive();
  expect(await promptBox()).toHaveValue(BAKER.prompt);
});

test("another way to play doesn't stop it: the idea is good for each", async () => {
  const { routes, arrive } = onItsWay();
  const page = open(routes);
  await press(page, ASK);
  await page.user.click(
    within(await heading(/game for/))
      .getAllByRole("button")
      .at(-1) as Element,
  );
  await page.user.click(await screen.findByRole("button", { name: "matching" }));
  expect(screen.getByText(THINKING)).toBeVisible();
  await arrive();
  expect(await promptBox()).toHaveValue(BAKER.prompt);
});

test("Make this game doesn't wait for it, and makes what they wrote", async () => {
  const { routes, arrive } = onItsWay();
  const page = open(routes);
  await page.user.type(await promptBox(), OWN);
  await press(page, ASK);
  await press(page, "Make this game");
  await heading("Making a game for Aina");
  await arrive();
  expect(page.asks()).toMatchObject([{ prompt: OWN, goals: [] }]);
  expect(address()).toContain(HERE);
});

test("with nothing there yet, Make this game says so, and the idea still comes", async () => {
  const { routes, arrive } = onItsWay();
  const page = open(routes);
  await press(page, ASK);
  await press(page, "Make this game");
  expect(screen.getByText("There's nothing to make yet.")).toBeVisible();
  await arrive();
  expect(await promptBox()).toHaveValue(BAKER.prompt);
  expect(screen.queryByText("There's nothing to make yet.")).toBeNull();
});

test("if no answer comes at all, they hear that, and can try again", async () => {
  const tooLate = () =>
    new Promise<{ body: unknown }>((resolve) => {
      setTimeout(() => {
        resolve({ body: TRAIN });
      }, 25_500);
    });
  const page = open({ "POST /api/prompts": [tooLate, { body: BAKER }] });
  await page.user.type(await promptBox(), OWN);
  await press(page, ASK);
  await later(16_000); // Our server may take this long.
  expect(screen.getByText(THINKING)).toBeVisible();
  await later(10_000);
  expect(await screen.findByRole("alert")).toHaveTextContent("We can't reach Learnosaur.");
  expect(await promptBox()).toHaveValue(OWN);
  await press(page, ASK);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(await promptBox()).toHaveValue(BAKER.prompt);
});

test("if the parent area has locked meanwhile, the page closes", async () => {
  const page = open({
    "GET /api/me": [me("parent"), me("device")],
    "POST /api/prompts": { status: 403, body: { detail: "You can't open this from here." } },
  });
  await press(page, ASK);
  expect(screen.queryByLabelText("What should it be about?")).toBeNull();
});

test("an idea stays when they choose another level, and the page says which one it was for", async () => {
  const FOR_EASY = "This idea was written for Medium. Tap “Another idea” for one at Easy level.";
  const page = open();
  await press(page, ASK);
  await choose(page, "Medium", "Easy");
  expect(await promptBox()).toHaveValue(BAKER.prompt);
  expect(screen.getByText(FOR_EASY)).toBeVisible();

  await press(page, ANOTHER);
  expect(asked(page)[1]).toMatchObject({ level: "easy" });
  expect(screen.queryByText(/was written for/)).toBeNull();
  await press(page, BEFORE);
  expect(screen.getByText(FOR_EASY)).toBeVisible();
  // It's theirs now, and they know which level they chose.
  await page.user.type(await promptBox(), " And a prize.");
  expect(screen.queryByText(/was written for/)).toBeNull();
});

/** Where the box and the bar at the bottom are. In a test nothing has a place of its own. */
function placed(section: { top: number; bottom: number }) {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this.matches("[data-held]")) return new DOMRect(0, 500, 390, 160);
    const { top, bottom } = this.matches("section") ? section : { top: 0, bottom: 0 };
    return new DOMRect(0, top, 390, bottom - top);
  });
  return vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => undefined);
}

test("on a phone the idea never comes behind the bar at the bottom", async () => {
  const page = open();
  await promptBox();
  const shown = placed({ top: 420, bottom: 700 });
  await press(page, ASK);
  // Once for the egg that thinks, and once for the idea: the goal above it has pushed it down.
  expect(shown).toHaveBeenCalledTimes(2);
  expect(shown.mock.contexts.every((it) => (it as Element).contains(document.activeElement))).toBe(
    true,
  );
});

test("if all of it is in sight already, the page stays where it is", async () => {
  const page = open();
  await promptBox();
  const shown = placed({ top: 120, bottom: 480 });
  await press(page, ASK);
  expect(await promptBox()).toHaveValue(BAKER.prompt);
  expect(shown).not.toHaveBeenCalled();
});

test("whoever changes something meanwhile isn't taken to the box", async () => {
  const page = open({ "POST /api/prompts": () => new Promise(() => undefined) });
  await promptBox();
  const shown = placed({ top: 420, bottom: 700 });
  await press(page, ASK);
  await screen.findByText(THINKING);
  shown.mockClear();
  await choose(page, "Medium", "Easy");
  expect(screen.queryByText(THINKING)).toBeNull();
  expect(shown).not.toHaveBeenCalled();
});
