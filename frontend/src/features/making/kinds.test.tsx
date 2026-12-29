import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AINA } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { button, GAME, heading, later, openMaking, promptBox, TO_PICK } from "../../test/making";
import { EVERY_KIND, OFFERED, offeringKinds } from "../../test/server";
import { madeUp } from "../../test/syllabus";

/** Each subject has only the kinds of game that suit it. Here Science has no slips to find. */

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const HERE = `/make#${AINA.id}`;
const SENTENCE = /^Make an? .+ game for .+ at .+ level, played by .+$/;
const ANY = "whatever fits best";
const SLIPS = "spotting the mistake";
const sentence = async () => (await heading(SENTENCE)).textContent.replaceAll("\u00a0", " ");
const word = async (name: string) => within(await heading(SENTENCE)).getByRole("button", { name });
const choices = (name: string) => within(screen.getByRole("group", { name }));
const ways = () =>
  choices("How it's played")
    .getAllByRole("button")
    .map(({ textContent }) => textContent);

const EVERYWHERE = offeringKinds({ maths: EVERY_KIND, science: EVERY_KIND });
const NO_SLIPS = offeringKinds({ maths: EVERY_KIND, science: ["sort", "match", "quick"] });
const WITH_SCIENCE = {
  [OFFERED]: NO_SLIPS,
  "GET /api/syllabus/science?year=3": { body: madeUp(3, "science") },
};
type Page = ReturnType<typeof openMaking>;

async function choose({ user }: Page, now: string, list: string, next: string) {
  await later(600); // Two taps on the same word at once would count as one.
  await user.click(await word(now));
  await user.click(await choices(list).findByRole("button", { name: next }));
}
const chooseSubject = (page: Page, now: string, next: string) => choose(page, now, "Subject", next);
const chooseWay = (page: Page, now: string, next: string) =>
  choose(page, now, "How it's played", next);
async function make({ user, asks }: Page) {
  await user.click(await button("Make this game"));
  await later(0);
  return asks().at(-1);
}

/** Someone wrote this in Science while it still had slips. */
async function askForSlips(page: Page) {
  await chooseSubject(page, "Maths", "Science");
  await chooseWay(page, ANY, SLIPS);
  await page.user.type(await promptBox(), "Eggs in the sun");
  expect(await sentence()).toMatch(/^Make a Science game .+ played by spotting the mistake$/);
}

test("a parent sees only the kinds of game that the subject has", async () => {
  const page = openMaking(HERE, [{}], WITH_SCIENCE);
  await page.user.click(await word(ANY));
  await choices("How it's played").findByRole("button", { name: "sorting" });
  expect(ways()).toEqual([
    ANY,
    "sorting",
    "matching",
    "putting things in order",
    SLIPS,
    "answering fast",
  ]);
  await chooseSubject(page, "Maths", "Science");
  await page.user.click(await word(ANY));
  expect(ways()).toEqual([ANY, "sorting", "matching", "answering fast"]);
});

test("a kind that the next subject doesn't have goes back to whatever fits best", async () => {
  const page = openMaking(HERE, [{}], WITH_SCIENCE);
  await chooseWay(page, ANY, SLIPS);
  await page.user.type(await promptBox(), "Eggs in the sun");
  await chooseSubject(page, "Maths", "Science");
  expect(await sentence()).toBe(
    "Make a Science game for Aina at Medium level, played by whatever fits best",
  );
  expect(await word("Science")).toHaveFocus();
  expect(await promptBox()).toHaveValue("Eggs in the sun");
  // It's gone for good, as the goals are, and doesn't come back by itself.
  await chooseSubject(page, "Science", "Maths");
  expect(await sentence()).toMatch(/^Make a Maths game .+ played by whatever fits best$/);
  await chooseSubject(page, "Maths", "Science");
  expect(await make(page)).toMatchObject({
    subject: "science",
    type: null,
    prompt: "Eggs in the sun",
  });
});

test("a kind that the next subject has too stays", async () => {
  const page = openMaking(HERE, [{}], WITH_SCIENCE);
  await chooseWay(page, ANY, "matching");
  await chooseSubject(page, "Maths", "Science");
  expect(await sentence()).toMatch(/^Make a Science game .+ played by matching$/);
  await page.user.type(await promptBox(), "Eggs");
  expect(await make(page)).toMatchObject({ subject: "science", type: "match" });
});

test("a game from before can be made again, played by whatever fits best", async () => {
  const [goal] = TO_PICK;
  const old = { ...GAME, subject: "science", type: "spot", title: "Slips in the sun" };
  const page = openMaking(`/game#${GAME.id}`, [{}], {
    ...WITH_SCIENCE,
    [`GET /api/games/${GAME.id}`]: { body: old },
  });
  await page.user.click(await button("Make it again"));
  await screen.findByRole("button", { name: `Take off: ${goal?.words ?? ""}` });
  expect(await sentence()).toMatch(/^Make a Science game .+ played by whatever fits best$/);
  expect(screen.getByText(/“Slips in the sun” again/)).toBeVisible();
  expect(await make(page)).toMatchObject({
    subject: "science",
    type: null,
    goals: [goal?.code],
    prompt: "Rounding, with eggs",
  });
});

test("the same if it's taken away while they're writing", async () => {
  const page = openMaking(HERE, [{}], { ...WITH_SCIENCE, [OFFERED]: [EVERYWHERE, NO_SLIPS] });
  await askForSlips(page);
  lookAgain();
  await later(0);
  expect(await sentence()).toMatch(/^Make a Science game .+ played by whatever fits best$/);
  expect(await promptBox()).toHaveValue("Eggs in the sun");
  expect(await make(page)).toMatchObject({ type: null, prompt: "Eggs in the sun" });
});

test("the same for what this tab kept from before", async () => {
  const first = openMaking(HERE, [{}], { ...WITH_SCIENCE, [OFFERED]: EVERYWHERE });
  await askForSlips(first);
  first.unmount();
  const page = openMaking(HERE, [{}], WITH_SCIENCE);
  expect(await promptBox()).toHaveValue("Eggs in the sun");
  await later(0);
  expect(await sentence()).toMatch(/^Make a Science game .+ played by whatever fits best$/);
  expect(await make(page)).toMatchObject({ type: null, prompt: "Eggs in the sun" });
});

test("the same for the words that are still there after a refusal", async () => {
  const refused = { step: "refused", problem: "We couldn't find enough good questions." } as const;
  const page = openMaking(HERE, [refused], {
    ...WITH_SCIENCE,
    [OFFERED]: [EVERYWHERE, NO_SLIPS],
  });
  await askForSlips(page);
  const first = await make(page);
  expect(first).toMatchObject({ type: "spot" });
  expect(await screen.findByRole("alert")).toHaveTextContent("enough good questions");
  await later(0);
  expect(await sentence()).toMatch(/^Make a Science game .+ played by whatever fits best$/);
  expect(await promptBox()).toHaveValue("Eggs in the sun");
  const second = await make(page);
  expect(second).toMatchObject({ type: null, prompt: "Eggs in the sun" });
  expect(second?.id).not.toBe(first?.id);
});

test("a suggestion leaves the kind as it is", async () => {
  const page = openMaking(HERE, [{}], {
    ...WITH_SCIENCE,
    "POST /api/prompts": { body: { prompt: "Practise this: nests.", goals: [] } },
  });
  await chooseSubject(page, "Maths", "Science");
  await chooseWay(page, ANY, "matching");
  await page.user.click(await button("Suggest a prompt"));
  await later(0);
  expect(await promptBox()).toHaveValue("Practise this: nests.");
  expect(await make(page)).toMatchObject({ type: "match", prompt: "Practise this: nests." });
});

test("until we know the kinds, what they chose stays, and nothing else is promised", async () => {
  const first = openMaking(HERE, [{}], WITH_SCIENCE);
  await chooseWay(first, ANY, SLIPS);
  await first.user.type(await promptBox(), "Eggs");
  first.unmount();
  const page = openMaking(HERE, [{}], { [OFFERED]: { status: 500, body: {} } });
  await page.user.click(await word(SLIPS));
  await later(0);
  expect(ways()).toEqual([ANY, SLIPS]);
  await page.user.keyboard("{Escape}");
  expect(await make(page)).toMatchObject({ subject: "maths", type: "spot" });
});
