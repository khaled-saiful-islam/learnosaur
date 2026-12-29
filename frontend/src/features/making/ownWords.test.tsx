import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AINA, DANISH } from "../../test/family";
import {
  button,
  GAME,
  heading,
  later,
  openMaking,
  promptBox,
  READY,
  TO_PICK,
} from "../../test/making";
import { goAcross } from "../../ui/route";
import { makeFor, makeWith } from "./address";

/** What a parent writes for one child never turns up for the other. Each child has a page of their own. */

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const FOR_AINA = makeFor(AINA.id);
const FOR_DANISH = makeFor(DANISH.id);
const [, GOAL] = TO_PICK;
if (!GOAL) throw new Error("Too few goals");
const GOING = [{ step: "writing" }] as const;
const TWINS = { "GET /api/children": { body: [AINA, { ...DANISH, year: AINA.year }] } };
const PUT_BACK = "Put my own words back";
type User = ReturnType<typeof openMaking>["user"];
type Routes = Parameters<typeof openMaking>[2];

const sentence = async () =>
  (await heading(/game for .+ at .+ level/)).textContent.replaceAll("\u00a0", " ");
const putBack = () => screen.queryByRole("button", { name: PUT_BACK });
/** Tap the child's name in the sentence, and choose the other one. */
async function change(user: User, from: string, to: string) {
  await user.click(within(await heading(/game for/)).getByRole("button", { name: from }));
  await user.click(await button(new RegExp(`^${to}, Year`)));
  expect(await sentence()).toContain(`for ${to} at`);
}
/** Aina's game is being made, and the parent has gone somewhere else. Says its ID. */
async function startForAina(routes: Routes = {}) {
  const page = openMaking(FOR_AINA, [...GOING], routes);
  await page.user.type(await promptBox(), "Eggs for tea");
  await page.user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  page.unmount();
  return page.asks()[0]?.id ?? "";
}

test("while a game for one is being made, the other's page is empty, and stays so after it", async () => {
  const id = await startForAina();
  const home = openMaking(`/parent#${DANISH.id}`, [...GOING]);
  await home.user.click(await screen.findByRole("link", { name: "Make a game for Danish" }));
  expect(await promptBox()).toHaveValue("");
  home.unmount();

  const ready = openMaking(`${FOR_AINA}/${id}`, [READY]);
  await heading("Nests of ten is ready!");
  ready.unmount();
  const next = openMaking(FOR_DANISH);
  expect(await promptBox()).toHaveValue("");
  next.unmount();
  // Her game is made, so there's nothing of it left on her page either.
  openMaking(FOR_AINA);
  expect(await promptBox()).toHaveValue("");
});

test("changed on the page itself: each has their own words, level and goals", async () => {
  const { user } = openMaking(makeWith(AINA.id, "maths", GOAL.code), [{}], TWINS);
  await button(`Take off: ${GOAL.words}`);
  await user.type(await promptBox(), "Eggs for tea");
  await user.click(await button("Medium"));
  await user.click(await button("Advanced"));

  await change(user, "Aina", "Danish");
  expect(await heading(/for Danish/)).toHaveFocus();
  expect(await promptBox()).toHaveValue("");
  expect(screen.queryByRole("button", { name: /^Take off/ })).toBeNull();
  expect(await sentence()).toContain("at Medium level");
  await user.type(await promptBox(), "Sharks who share");

  await change(user, "Danish", "Aina");
  expect(await promptBox()).toHaveValue("Eggs for tea");
  expect(await button(`Take off: ${GOAL.words}`)).toBeVisible();
  expect(await sentence()).toContain("at Advanced level");
  await change(user, "Aina", "Danish");
  expect(await promptBox()).toHaveValue("Sharks who share");
});

test("before they change the child, the page says that their words stay", async () => {
  const { user } = openMaking(FOR_AINA);
  await user.click(await button("Aina"));
  expect(screen.queryByText(/^What you wrote stays/)).toBeNull();
  await user.keyboard("{Escape}");
  await user.type(await promptBox(), "Eggs for tea");
  await later(600); // Sooner, it would be a double tap.
  await user.click(await button("Aina"));
  expect(screen.getByText(/^What you wrote stays/)).toHaveTextContent(
    "What you wrote stays on Aina's page.",
  );
});

test("also after Back, and after loading the page again", async () => {
  const first = openMaking("/parent");
  await first.user.click(await screen.findByRole("link", { name: "Make a game" }));
  await first.user.type(await promptBox(), "Eggs for tea");
  window.history.back();
  await later(50);
  await first.user.click(await button(/^Danish/));
  await first.user.click(await screen.findByRole("link", { name: "Make a game" }));
  expect(await sentence()).toContain("for Danish");
  expect(await promptBox()).toHaveValue("");
  first.unmount();

  const again = openMaking(FOR_DANISH);
  expect(await promptBox()).toHaveValue("");
  again.unmount();
  openMaking(FOR_AINA);
  expect(await promptBox()).toHaveValue("Eggs for tea");
});

test.each([
  ["refused", "This isn't school work.", "Practise this: ten eggs."],
  ["failed", "It didn't work this time.", null],
] as const)(
  "a game that's %s brings the words back for that child only",
  async (step, problem, instead) => {
    const id = await startForAina();
    const other = openMaking(FOR_DANISH, [...GOING]);
    await other.user.type(await promptBox(), "Sharks who share");
    other.unmount();

    const { user } = openMaking(`${FOR_AINA}/${id}`, [{ step, problem, instead }]);
    expect(await screen.findByRole("alert")).toHaveTextContent(problem);
    expect(await promptBox()).toHaveValue("Eggs for tea");
    await change(user, "Aina", "Danish");
    // Why it didn't work is about her game too, and so are the words we'd use instead.
    expect(screen.queryByRole("alert")).toBeNull();
    expect(await promptBox()).toHaveValue("Sharks who share");
    await change(user, "Danish", "Aina");
    expect(await promptBox()).toHaveValue("Eggs for tea");
  },
);

test("what's wrong with one child's words isn't said on the other's page", async () => {
  const { user } = openMaking(FOR_AINA, [{}], {
    "POST /api/builds": { status: 422, body: { detail: "Nothing was left of it." } },
  });
  await user.type(await promptBox(), "Eggs for tea");
  await user.click(await button("Make this game"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Nothing was left of it.");
  await change(user, "Aina", "Danish");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(await promptBox()).toHaveValue("");
});

test("their own words can only be put back for the child they're about", async () => {
  const first = openMaking(FOR_AINA);
  await first.user.type(await promptBox(), "Eggs for tea");
  first.unmount();

  // A goal that was tapped for the other child
  const tapped = openMaking(makeWith(DANISH.id, "maths", "5Nc.01"));
  expect(await sentence()).toContain("for Danish");
  expect(await promptBox()).toHaveValue("");
  expect(putBack()).toBeNull();
  tapped.unmount();

  // A game that's made again for the other child
  const again = openMaking(`/game#${GAME.id}`, [{}], {
    "GET /api/children": { body: [AINA, { ...DANISH, year: 3 }] },
    [`GET /api/games/${GAME.id}`]: { body: { ...GAME, shared_with: [DANISH.id] } },
  });
  await again.user.click(await button("Make it again"));
  expect(await sentence()).toContain("for Danish");
  expect(putBack()).toBeNull();
  // That it's a game made again is about his page too.
  await change(again.user, "Danish", "Aina");
  expect(screen.queryByText(/the old one stays/)).toBeNull();
  expect(await promptBox()).toHaveValue("Eggs for tea");
});

test("words that a suggestion took the place of stay with their child too", async () => {
  const { user } = openMaking(FOR_AINA, [{}], {
    "POST /api/prompts": { body: { prompt: "Ten nests", goals: [] } },
  });
  await user.type(await promptBox(), "Eggs for tea");
  await user.click(await button("Suggest an idea"));
  expect(await button(PUT_BACK)).toBeVisible();
  await change(user, "Aina", "Danish");
  expect(putBack()).toBeNull();
  expect(await promptBox()).toHaveValue("");
});

test("a suggestion that comes when the other child's page is open changes nothing there", async () => {
  let answer: (it: { body: unknown }) => void = () => undefined;
  const { user } = openMaking(FOR_AINA, [{}], {
    "POST /api/prompts": () => new Promise((resolve) => (answer = resolve)),
  });
  await user.type(await promptBox(), "Eggs for tea");
  await user.click(await button("Suggest an idea"));
  // The browser's own Back or Forward can do this at any time.
  act(() => {
    goAcross(FOR_DANISH);
  });
  expect(await sentence()).toContain("for Danish");
  answer({ body: { prompt: "Ten nests for Aina", goals: [] } });
  await later(0);
  expect(await promptBox()).toHaveValue("");
});

test("nothing of another family stays in this tab", async () => {
  const first = openMaking(FOR_AINA);
  await first.user.type(await promptBox(), "Eggs for tea");
  first.unmount();
  const other = { ...AINA, id: "z9", nickname: "Zara" };
  openMaking(makeFor(other.id), undefined, { "GET /api/children": { body: [other] } });
  expect(await promptBox()).toHaveValue("");
  const kept = Array.from(sessionStorage, (_, i) =>
    sessionStorage.getItem(sessionStorage.key(i) ?? ""),
  );
  expect(kept.length).toBeGreaterThan(0);
  expect(kept.join()).not.toContain("Eggs for tea");
});

test("a game that was made a moment ago is made again for the same child, also with twins", async () => {
  const { user } = openMaking(`${FOR_DANISH}/b1`, [READY], TWINS);
  await user.click(await button("Make it again"));
  expect(await sentence()).toContain("for Danish");
  expect(await promptBox()).toHaveValue("Rounding, with eggs");
  await change(user, "Danish", "Aina");
  expect(await promptBox()).toHaveValue("");
});

const AT_A_GOAL = makeWith(AINA.id, "maths", "3Ni.01");
const DIDNT_WORK = [{ step: "failed", problem: "It didn't work this time." }] as const;

async function expectWordsBack(user: User, words = "Eggs for tea") {
  await user.click(await button(PUT_BACK));
  expect(await promptBox()).toHaveValue(words);
}

test("the words of a game that didn't work aren't lost when the page is filled for a goal", async () => {
  const id = await startForAina();
  const failed = openMaking(`${FOR_AINA}/${id}`, [...DIDNT_WORK]);
  expect(await promptBox()).toHaveValue("Eggs for tea");
  failed.unmount();
  const { user } = openMaking(AT_A_GOAL);
  expect(await promptBox()).toHaveValue("");
  await expectWordsBack(user);
});

test("nor when another game is made again", async () => {
  const id = await startForAina();
  const failed = openMaking(`${FOR_AINA}/${id}`, [...DIDNT_WORK]);
  await promptBox();
  failed.unmount();
  const { user } = openMaking(`/game#${GAME.id}`, [{}], {
    [`GET /api/games/${GAME.id}`]: { body: { ...GAME, shared_with: [AINA.id] } },
  });
  await user.click(await button("Make it again"));
  expect(await sentence()).toContain("for Aina");
  await expectWordsBack(user);
});

test("nor when it only fails while they're writing the next one", async () => {
  const id = await startForAina();
  const next = openMaking(AT_A_GOAL, [...GOING]);
  await next.user.type(await promptBox(), "Shells");
  // Nobody knows yet that it won't work, so there's nothing to put back.
  expect(putBack()).toBeNull();
  next.unmount();
  const { user } = openMaking(`${FOR_AINA}/${id}`, [...DIDNT_WORK]);
  expect(await promptBox()).toHaveValue("Shells");
  await expectWordsBack(user);
  await later(600);
  await expectWordsBack(user, "Shells");
});

test("an idea of ours that didn't work isn't kept as if it was theirs", async () => {
  const idea = { "POST /api/prompts": { body: { prompt: "Ten nests", goals: [] } } };
  const first = openMaking(FOR_AINA, [...GOING], idea);
  await first.user.click(await button("Suggest an idea"));
  await screen.findByDisplayValue("Ten nests");
  await first.user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  first.unmount();
  const next = openMaking(AT_A_GOAL, [...GOING]);
  await promptBox();
  next.unmount();
  openMaking(`${FOR_AINA}/${first.asks()[0]?.id ?? ""}`, [...DIDNT_WORK]);
  await promptBox();
  expect(putBack()).toBeNull();
});
