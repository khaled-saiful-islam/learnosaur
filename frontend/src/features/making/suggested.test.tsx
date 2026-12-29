import { screen, within } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { AINA, DANISH } from "../../test/family";
import { button, heading, later, openMaking, promptBox, READY, TO_PICK } from "../../test/making";
import { OFFERED, offering } from "../../test/server";
import { madeUp } from "../../test/syllabus";
import { makeFor, makeWith } from "./address";

/**
 * Words we suggested take the place of the parent's own, and theirs can be put back until they've
 * done that or made the game. Ours go with the subject they were for.
 */
beforeEach(() => {
  sessionStorage.clear();
});

const HERE = makeFor(AINA.id);
const OWN = "My own eggs";
const OURS = "A long-neck counts its eggs in tens.";
const PUT_BACK = "Put my own words back";
const [GOAL, OTHER] = TO_PICK;
if (!GOAL || !OTHER) throw new Error("Too few goals");
const ROUTES = {
  "POST /api/prompts": { body: { prompt: OURS, goals: [GOAL.code] } },
  [OFFERED]: offering("maths", "english"),
  "GET /api/syllabus/english?year=3": { body: madeUp(3, "english") },
};
const REFUSED = { step: "refused", problem: "This isn't in Maths.", instead: "Ten eggs." } as const;

type Page = ReturnType<typeof openMaking>;
type States = Parameters<typeof openMaking>[1];
type Routes = Parameters<typeof openMaking>[2];
const open = (address = HERE, states: States = [{}], more: Routes = {}) =>
  openMaking(address, states, { ...ROUTES, ...more });
const putBack = () => screen.queryByRole("button", { name: PUT_BACK });
const word = async (name: string) =>
  within(await heading(/game for .+ at .+ level/)).getByRole("button", { name });

/** They wrote something, or nothing, and asked us for an idea. */
async function suggest({ user }: Page, own = OWN) {
  if (own) await user.type(await promptBox(), own);
  await user.click(await button("Suggest an idea"));
  await screen.findByDisplayValue(OURS);
}
async function changeChild({ user }: Page, from: string, to: string) {
  await user.click(await word(from));
  await user.click(await button(new RegExp(`^${to}, Year`)));
  await word(to);
}
async function chooseEnglish({ user }: Page) {
  await user.click(await word("Maths"));
  await user.click(await screen.findByRole("button", { name: "English" }));
  await word("English");
}

test.each<[string, (page: Page) => Promise<unknown>]>([
  [
    "the goals",
    async ({ user }) => {
      await user.click(await button("Change what it practises"));
      await user.click(await button("Done"));
    },
  ],
  [
    "the other child's page",
    async (page) => {
      await changeChild(page, "Aina", "Danish");
      expect(putBack()).toBeNull();
      expect(await promptBox()).toHaveValue("");
      await changeChild(page, "Danish", "Aina");
    },
  ],
  [
    "the home page",
    async ({ user }) => {
      await user.click(await button("Back to nests"));
      await user.click(await screen.findByRole("link", { name: "Make a game" }));
    },
  ],
])("their own words can still be put back after a look at %s", async (_, look) => {
  const page = open();
  await suggest(page);
  await look(page);
  expect(await promptBox()).toHaveValue(OURS);
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});

test("also after loading the page again, and only once", async () => {
  const first = open();
  await suggest(first);
  first.unmount();
  const second = open();
  await second.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
  second.unmount();
  open();
  expect(await promptBox()).toHaveValue(OWN);
  expect(putBack()).toBeNull();
});

test("after loading the page again, they never turn up for the other child", async () => {
  const first = open();
  await suggest(first);
  first.unmount();
  open(makeFor(DANISH.id));
  expect(await promptBox()).toHaveValue("");
  expect(putBack()).toBeNull();
});

test("a second suggestion doesn't take the place of their own words", async () => {
  const page = open(HERE, [{}], {
    "POST /api/prompts": [ROUTES["POST /api/prompts"], { body: { prompt: "Nests", goals: [] } }],
  });
  await suggest(page);
  await later(600); // Sooner, it would be a double tap.
  await page.user.click(await button("Another idea"));
  await screen.findByDisplayValue("Nests");
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});

const TWO_PROMPTS: Routes = {
  "POST /api/prompts": [ROUTES["POST /api/prompts"], { body: { prompt: "Nests", goals: [] } }],
};
test.each([
  ["a space", " ", "Another idea"],
  ["a few words", " And nests.", "Suggest an idea"],
])("nor does it after they added %s to the first one", async (_, added, ask) => {
  const page = open(HERE, [{}], TWO_PROMPTS);
  await suggest(page);
  await page.user.type(await promptBox(), added);
  await later(600);
  await page.user.click(await button(ask));
  await screen.findByDisplayValue("Nests");
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});

test("new words of their own take the place of the older ones", async () => {
  const page = open(HERE, [{}], TWO_PROMPTS);
  await suggest(page);
  await page.user.clear(await promptBox());
  await page.user.type(await promptBox(), "Something else of mine");
  await later(600);
  await page.user.click(await button("Suggest an idea"));
  await screen.findByDisplayValue("Nests");
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue("Something else of mine");
});

test("and the older ones aren't lost either: they come back after those", async () => {
  const page = open(HERE, [{}], TWO_PROMPTS);
  await suggest(page);
  await page.user.clear(await promptBox());
  await page.user.type(await promptBox(), "Something else of mine");
  // They're in the way of nothing: what's in the box now can be put back again too.
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue("Something else of mine");

  await later(600);
  await page.user.click(await button("Suggest an idea"));
  await screen.findByDisplayValue("Nests");
  page.unmount();
  const again = open(HERE, [{}], TWO_PROMPTS);
  await again.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue("Something else of mine");
  await again.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});

test("what they add to our idea isn't lost when they put their own words back", async () => {
  const page = open();
  await suggest(page);
  await page.user.type(await promptBox(), " Only numbers under 50, please.");
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(`${OURS} Only numbers under 50, please.`);
});

const ADDED = " And a crab helps.";
/** They added a sentence to our idea. */
async function addToIdea(page: Page) {
  await suggest(page);
  await page.user.type(await promptBox(), ADDED);
  await later(600);
}
/** Both come back: first what's all theirs, then our idea with their sentence. */
async function expectBothBack({ user }: Page) {
  await user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
  await user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(`${OURS}${ADDED}`);
}

test("nor when other ideas come, however many", async () => {
  const third = { body: { prompt: "Shells", goals: [] } };
  const ideas = [ROUTES["POST /api/prompts"], { body: { prompt: "Nests", goals: [] } }, third];
  const page = open(HERE, [{}], { "POST /api/prompts": ideas });
  await addToIdea(page);
  await page.user.click(await button("Suggest an idea"));
  await screen.findByDisplayValue("Nests");
  await later(600);
  await page.user.click(await button("Another idea"));
  await screen.findByDisplayValue("Shells");
  await expectBothBack(page);
});

test("nor when the page is filled for a goal", async () => {
  const first = open();
  await addToIdea(first);
  first.unmount();
  await expectBothBack(open(makeWith(AINA.id, "maths", OTHER.code)));
});

test("a goal tapped on the map loses neither what's in the box nor what was there before", async () => {
  const page = open(HERE, [{}], TWO_PROMPTS);
  await suggest(page);
  await page.user.clear(await promptBox());
  await page.user.type(await promptBox(), "Something else of mine");
  page.unmount();
  const other = open(makeWith(AINA.id, "maths", OTHER.code));
  await button(`Take off: ${OTHER.words}`);
  await other.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue("Something else of mine");
  await other.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});

test("without words of their own, the suggestion they changed is what they get back", async () => {
  const page = open(HERE, [{}], TWO_PROMPTS);
  await suggest(page, "");
  await page.user.type(await promptBox(), " And nests.");
  await later(600);
  await page.user.click(await button("Suggest an idea"));
  await screen.findByDisplayValue("Nests");
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(`${OURS} And nests.`);
});

test("a goal tapped on the map, after a suggestion, keeps their own words too", async () => {
  const first = open();
  await suggest(first);
  first.unmount();
  const { user } = open(makeWith(AINA.id, "maths", OTHER.code));
  expect(await button(PUT_BACK)).toBeVisible();
  expect(await promptBox()).toHaveValue("");
  await user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});

test("words for a refused game can be put back too, also after a game from ours is made", async () => {
  // Back from the goals, the page asks about the refused one again.
  const page = open(HERE, [REFUSED, REFUSED, READY]);
  await page.user.type(await promptBox(), OWN);
  await page.user.click(await button("Make this game"));
  await page.user.click(await button("Use these words"));
  expect(await promptBox()).toHaveValue(REFUSED.instead);
  await page.user.click(await button(/^Pick what to practise/));
  await page.user.click(await button("Done"));
  expect(await button(PUT_BACK)).toBeVisible();

  await page.user.click(await button("Make this game"));
  await page.user.click(await button("Make another game"));
  expect(await promptBox()).toHaveValue("");
  // No game was made from what they wrote, so it isn't lost.
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});

test("work that this tab kept before we noted what we suggested still opens", async () => {
  const draft = { subject: "maths", level: "easy", type: null, goals: [], year: 3, id: "d1" };
  const work = { draft: { ...draft, prompt: OURS }, again: null, before: OWN, sent: null };
  const kept = [{ childId: AINA.id, work: { ...work, earlier: [] } }];
  sessionStorage.setItem("learnosaur-making-4", JSON.stringify(kept));
  const page = open();
  expect(await promptBox()).toHaveValue(OURS);
  // Nobody knows whose words these are, so they stay.
  await chooseEnglish(page);
  expect(await promptBox()).toHaveValue(OURS);
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});

test.each([
  ["their own words come back", OWN],
  ["the box is empty again", ""],
])("with another subject, what we suggested goes: %s", async (_, own) => {
  const first = open();
  await suggest(first, own);
  first.unmount();
  const page = open();
  await chooseEnglish(page);
  expect(await promptBox()).toHaveValue(own);
  expect(putBack()).toBeNull();
});

test("the words we'd use instead go with their subject too", async () => {
  const page = open(HERE, [REFUSED]);
  await page.user.type(await promptBox(), OWN);
  await page.user.click(await button("Make this game"));
  await page.user.click(await button("Use these words"));
  await chooseEnglish(page);
  expect(await promptBox()).toHaveValue(OWN);
});

test("with another subject, what they changed in our words stays, and so do their own", async () => {
  const page = open();
  await suggest(page);
  await page.user.type(await promptBox(), " Easy ones first.");
  await chooseEnglish(page);
  expect(await promptBox()).toHaveValue(`${OURS} Easy ones first.`);
  await page.user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(OWN);
});
