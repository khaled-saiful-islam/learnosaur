import { screen, within } from "@testing-library/react";
import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { AINA, DANISH } from "../../test/family";
import { address, button, heading, later, openMaking, promptBox, TO_PICK } from "../../test/making";
import { topicButton, topicList, topicsIn } from "../../test/topics";
import { lookAgain } from "../../test/lookAgain";
import { me, OFFERED, offering } from "../../test/server";
import { madeUp } from "../../test/syllabus";

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const HERE = `/make#${AINA.id}`;
const SENTENCE = /^Make an? .+ game for .+ at .+ level, played by .+$/;
const sentence = async () => (await heading(SENTENCE)).textContent.replaceAll("\u00a0", " ");
/** A word of the sentence, not one of the choices below it */
const word = async (name: string) => within(await heading(SENTENCE)).getByRole("button", { name });
const choices = (name: string) => within(screen.getByRole("group", { name }));
const goalBox = (code = "") =>
  screen.findByRole("checkbox", { name: (words) => words.includes(code) });
const [FIRST, SECOND, THIRD, FOURTH] = TO_PICK;
if (!FIRST || !SECOND || !THIRD || !FOURTH) throw new Error("Too few goals");

test("a parent goes from the home page to a sentence about their child", async () => {
  const { user } = openMaking("/parent");
  await user.click(await screen.findByRole("link", { name: "Make a game" }));
  expect(await sentence()).toBe(
    "Make a Maths game for Aina at Medium level, played by whatever fits best",
  );
  expect(await heading(SENTENCE)).toHaveFocus();
  expect(document.title).toBe("Make a game | Learnosaur");
  expect(address()).toBe(HERE);
  await user.click(await button("Back to nests"));
  expect(await heading("What will they play next?")).toBeVisible();
});

test("the egg on the home page makes a game for the nest that's open", async () => {
  const { user } = openMaking(`/parent#${DANISH.id}`);
  await user.click(await screen.findByRole("link", { name: "Make a game" }));
  expect(await sentence()).toContain("for Danish at");
});

test("someone else's child, or none, leads back home", async () => {
  openMaking("/make#nobody");
  expect(await heading("What will they play next?")).toBeVisible();
});

test("tap a word to change it", async () => {
  const { user } = openMaking(HERE);
  await user.click(await word("Medium"));
  expect(await word("Medium")).toHaveAttribute("aria-expanded", "true");
  // The keyboard starts at what it is now.
  expect(choices("Level").getByRole("button", { name: "Medium" })).toHaveFocus();
  await user.click(choices("Level").getByRole("button", { name: "Advanced" }));
  expect(screen.queryByRole("group", { name: "Level" })).toBeNull();
  expect(await word("Advanced")).toHaveFocus();

  await user.click(await word("whatever fits best"));
  await user.click(
    choices("How it's played").getByRole("button", { name: "putting things in order" }),
  );
  expect(await sentence()).toBe(
    "Make a Maths game for Aina at Advanced level, played by putting things in order",
  );
});

test("Escape leaves a word as it was, and only one is open at a time", async () => {
  const { user } = openMaking(HERE);
  await user.click(await word("Medium"));
  await user.click(await word("Aina"));
  expect(screen.queryByRole("group", { name: "Level" })).toBeNull();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("group", { name: "Who it's for" })).toBeNull();
  expect(await word("Aina")).toHaveFocus();
  expect(await sentence()).toContain("for Aina at Medium");
});

test("only Maths can be made now, and the page says so", async () => {
  const { user } = openMaking(HERE);
  await user.click(await word("Maths"));
  const subjects = choices("Subject");
  expect(subjects.getAllByRole("button").map((it) => it.textContent)).toEqual(["Maths"]);
  expect(subjects.getByText("It's the only subject for now.")).toBeVisible();
});

test("a double tap on a word opens it, and doesn't close it again", async () => {
  const { user } = openMaking(HERE);
  await user.dblClick(await word("Medium"));
  expect(screen.getByRole("group", { name: "Level" })).toBeVisible();
});

test("only the year goes to the server, never the child or their name", async () => {
  const { user, asks } = openMaking(HERE);
  await user.type(await promptBox(), "  Rounding, with eggs ");
  await user.click(await button("Make this game"));
  expect(await heading("Making a game for Aina")).toBeVisible();
  const [ask] = asks();
  expect(ask).toEqual({
    id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
    year: 3,
    subject: "maths",
    level: "medium",
    type: null,
    goals: [],
    prompt: "Rounding, with eggs",
  });
  expect(address()).toBe(`${HERE}/${ask?.id ?? ""}`);
});

test("another child has another year, with other goals", async () => {
  const { user, asks } = openMaking(HERE);
  await user.click(await button(/^Pick what to practise from Year 3 Maths/));
  await user.click(await goalBox(FIRST.code));
  await user.click(await button("Done"));
  expect(await screen.findByText(FIRST.words)).toBeVisible();
  await user.type(await promptBox(), "Eggs");

  await user.click(await word("Aina"));
  await user.click(choices("Who it's for").getByRole("button", { name: "Danish, Year 5" }));
  expect(await sentence()).toContain("for Danish at");
  expect(screen.queryByText(FIRST.words)).toBeNull();
  expect(await button(/from Year 5 Maths/)).toBeVisible();
  // What they wrote was for Aina.
  expect(await promptBox()).toHaveValue("");
  await user.type(await promptBox(), "Sharks");
  await user.click(await button("Make this game"));
  await heading("Making a game for Danish");
  expect(asks()).toMatchObject([{ year: 5, goals: [], prompt: "Sharks" }]);
});

test("nothing to make yet: the page says what to do, and asks for nothing", async () => {
  const { user, asks } = openMaking(HERE);
  await user.type(await promptBox(), "   ");
  await user.click(await button("Make this game"));
  expect(await screen.findByRole("alert")).toHaveTextContent("There's nothing to make yet.");
  expect(asks()).toEqual([]);
  await user.type(await promptBox(), "Eggs");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a prompt that's too long says by how much, and isn't sent", async () => {
  const { user, asks } = openMaking(HERE);
  await user.click(await promptBox());
  await user.paste("e".repeat(580));
  expect(screen.getByText("20 letters left")).toBeVisible();
  await user.paste("🥚".repeat(21));
  expect(screen.getByText("That's 1 letter too long.")).toBeVisible();
  await user.click(await button("Make this game"));
  expect(asks()).toEqual([]);
  expect(await promptBox()).toHaveFocus();
  // Nothing they wrote was cut off.
  expect(await promptBox()).toHaveValue("e".repeat(580) + "🥚".repeat(21));
});

test("a parent picks up to three goals, from the same list as before", async () => {
  const { user, asks } = openMaking(HERE);
  await user.click(await button(/^Pick what to practise/));
  expect(await heading("What should it practise?")).toHaveFocus();
  expect(address()).toBe(`${HERE}/goals`);
  expect(await topicList()).toBeVisible();
  expect(screen.getByText("0 of 3 picked")).toBeVisible();
  await user.click(await topicButton(topicsIn(madeUp(3))[0]?.name ?? ""));
  for (const { code } of [FIRST, SECOND, THIRD]) await user.click(await goalBox(code));
  expect(screen.getByText("3 of 3 picked")).toBeVisible();
  const [picked, free] = [await goalBox(FIRST.code), await goalBox(FOURTH.code)];
  expect(picked).not.toHaveAttribute("aria-disabled", "true");
  expect(free).toHaveAttribute("aria-disabled", "true");
  // The box itself can't be seen, so the drawn one has to show it.
  expect(picked.closest("label")?.querySelector("[data-tick]")).toBeInTheDocument();
  expect(free.closest("label")?.querySelector("[data-tick]")).toBeNull();

  await user.click(await goalBox(FOURTH.code));
  expect(await goalBox(FOURTH.code)).not.toBeChecked();
  expect(screen.getByText("3 is the most for one game. Take one off first.")).toBeVisible();
  await user.click(await goalBox(SECOND.code));
  expect(screen.getByText("2 of 3 picked")).toBeVisible();

  await user.click(await button("Done"));
  expect(await sentence()).toContain("Aina");
  expect(screen.getByText(FIRST.words)).toBeVisible();
  await user.click(await button(`Take off: ${FIRST.words}`));
  expect(screen.queryByText(FIRST.words)).toBeNull();
  // A goal is enough. The prompt may stay empty.
  await user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(asks()).toMatchObject([{ goals: [THIRD.code], prompt: "" }]);
});

test("a goal for doing together can't be picked, and says why", async () => {
  const { user } = openMaking(`${HERE}/goals`);
  await goalBox(FIRST.code);
  let boxes = 0;
  for (const { name, objectives } of topicsIn(madeUp(3))) {
    await user.click(await topicButton(name));
    boxes += screen.queryAllByRole("checkbox").length;
    const apart = objectives.filter(({ practice }) => practice === "together");
    expect(screen.queryAllByText(/no game can help/i)).toHaveLength(apart.length > 0 ? 1 : 0);
    for (const { code } of apart) {
      const line = screen.getByText(code).closest("li");
      expect(line?.querySelector("input")).toBeNull();
    }
  }
  expect(boxes).toBe(TO_PICK.length);
});

test("each topic says how many of its goals are picked", async () => {
  const { user } = openMaking(`${HERE}/goals`);
  const [first, second] = topicsIn(madeUp(3));
  const [other] = second?.objectives ?? [];
  await user.click(await goalBox(FIRST.code));
  await user.click(await goalBox(SECOND.code));
  expect(await topicButton(first?.name ?? "")).toHaveTextContent("2 picked");
  expect(await topicButton(second?.name ?? "")).not.toHaveTextContent(/picked/);
  await user.click(await topicButton(second?.name ?? ""));
  await user.click(await goalBox(other?.code));
  expect(await topicButton(second?.name ?? "")).toHaveTextContent("1 picked");
  // What was picked elsewhere is still picked when they come back to it.
  await user.click(await topicButton(first?.name ?? ""));
  expect(await goalBox(SECOND.code)).toBeChecked();
});

test("a double tap on a goal picks it, and doesn't take it off again", async () => {
  const { user } = openMaking(`${HERE}/goals`);
  await user.dblClick(await goalBox(FIRST.code));
  expect(await goalBox(FIRST.code)).toBeChecked();
});

test("the browser's Back goes from the goals to the sentence, with the goals picked", async () => {
  const { user } = openMaking(HERE);
  await user.click(await button(/^Pick what to practise/));
  await user.click(await goalBox(FIRST.code));
  window.history.back();
  expect(await sentence()).toContain("Aina");
  expect(screen.getByText(FIRST.words)).toBeVisible();
});

const SUGGESTED = {
  body: { prompt: "A long-neck counts its eggs in tens.", goals: [SECOND.code] },
};

test("Suggest an idea fills in words to change, and builds nothing", async () => {
  const { user, sent, asks } = openMaking(HERE, undefined, { "POST /api/prompts": SUGGESTED });
  await user.click(await button("Suggest an idea"));
  expect(await screen.findByDisplayValue(SUGGESTED.body.prompt)).toBe(await promptBox());
  expect(sent.find(({ route }) => route === "POST /api/prompts")?.body).toEqual({
    year: 3,
    subject: "maths",
    level: "medium",
    goals: [],
  });
  expect(screen.getByText(SECOND.words)).toBeVisible();
  expect(screen.getByText("You can change anything in it.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Put my own words back" })).toBeNull();
  expect(asks()).toEqual([]);
  await user.type(await promptBox(), " Easy ones first.");
  await user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(asks()).toMatchObject([
    { prompt: `${SUGGESTED.body.prompt} Easy ones first.`, goals: [SECOND.code] },
  ]);
});

test("a suggestion never costs someone their own words", async () => {
  const { user } = openMaking(HERE, undefined, { "POST /api/prompts": SUGGESTED });
  await user.type(await promptBox(), "My own eggs");
  await user.click(await button("Suggest an idea"));
  await user.click(await button("Put my own words back"));
  expect(await promptBox()).toHaveValue("My own eggs");
  expect(await promptBox()).toHaveFocus();
});

test("a suggestion that doesn't come leaves everything as it was", async () => {
  const { user } = openMaking(HERE, undefined, {
    "POST /api/prompts": { status: 503, body: { detail: "We can't think of one now." } },
  });
  await user.type(await promptBox(), "My own eggs");
  await user.click(await button("Suggest an idea"));
  expect(await screen.findByRole("alert")).toHaveTextContent("We can't think of one now.");
  expect(await promptBox()).toHaveValue("My own eggs");
});

test("while a suggestion is on its way, everything but the box can change, and then it's dropped", async () => {
  const { user } = openMaking(HERE, undefined, {
    "POST /api/prompts": () =>
      new Promise((reply) =>
        setTimeout(() => {
          reply(SUGGESTED);
        }, 20_000),
      ),
  });
  await user.click(await button("Suggest an idea"));
  expect(screen.getByText("Thinking of a game…")).toBeVisible();
  await user.type(await promptBox(), "Too early");
  expect(await promptBox()).toHaveValue("");
  await user.click(await word("Medium"));
  await user.click(choices("Level").getByRole("button", { name: "Easy" }));
  expect(screen.queryByText("Thinking of a game…")).toBeNull();
  await user.type(await promptBox(), "My own eggs");
  await later(20_000);
  expect(await promptBox()).toHaveValue("My own eggs");
});

test("what they wrote is still there after loading the page again", async () => {
  const first = openMaking(HERE);
  await first.user.type(await promptBox(), "Eggs for tea");
  await first.user.click(await word("Medium"));
  await first.user.click(choices("Level").getByRole("button", { name: "Easy" }));
  first.unmount();
  openMaking(HERE);
  expect(await promptBox()).toHaveValue("Eggs for tea");
  expect(await sentence()).toContain("at Easy level");
});

test("picked goals are sent even if their list doesn't load", async () => {
  const first = openMaking(`${HERE}/goals`);
  await first.user.click(await goalBox(FIRST.code));
  await first.user.click(await goalBox(SECOND.code));
  first.unmount();
  const { user, asks } = openMaking(HERE, undefined, {
    "GET /api/syllabus/maths?year=3": { status: 503, body: { detail: "We can't show it now." } },
  });
  // They can't see which ones, so the page says how many.
  expect(await screen.findByText("2 of 3 picked.")).toBeVisible();
  await user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(asks()).toMatchObject([{ goals: [FIRST.code, SECOND.code] }]);
});

test("another family on the same device starts with an empty page", async () => {
  const first = openMaking(HERE);
  await first.user.type(await promptBox(), "Eggs for tea");
  first.unmount();
  const other = { ...AINA, id: "z9", nickname: "Zara" };
  openMaking("/make#z9", undefined, { "GET /api/children": { body: [other] } });
  expect(await promptBox()).toHaveValue("");
});

test("a browser that keeps nothing can still make a game", async () => {
  vi.stubGlobal("sessionStorage", {
    getItem: () => {
      throw new Error("Not allowed");
    },
    setItem: () => {
      throw new Error("Not allowed");
    },
  });
  const { user } = openMaking(HERE);
  await user.type(await promptBox(), "Eggs");
  await user.click(await button("Make this game"));
  expect(await heading("Making a game for Aina")).toBeVisible();
  vi.unstubAllGlobals();
});

test("the page is only for a parent", async () => {
  openMaking(HERE, undefined, { "GET /api/me": me("device") });
  expect(await heading("Welcome back")).toBeVisible();
});

const WITH_ENGLISH = {
  [OFFERED]: offering("maths", "english"),
  "GET /api/syllabus/english?year=3": { body: madeUp(3, "english") },
};

test("another subject can be chosen, and the page then talks about that one", async () => {
  const { user, asks } = openMaking(HERE, [{}], WITH_ENGLISH);
  expect(await promptBox()).toHaveAttribute("placeholder", expect.stringMatching(/numbers/));
  await user.click(await word("Maths"));
  await choices("Subject").findByRole("button", { name: "English" });
  const all = choices("Subject").getAllByRole("button");
  expect(all.map(({ textContent }) => textContent)).toEqual(["Maths", "English"]);
  expect(screen.queryByText("It's the only subject for now.")).toBeNull();
  await user.click(choices("Subject").getByRole("button", { name: "English" }));
  expect(await sentence()).toBe(
    "Make an English game for Aina at Medium level, played by whatever fits best",
  );
  expect(await word("English")).toHaveFocus();
  expect(await promptBox()).toHaveAttribute("placeholder", expect.not.stringMatching(/numbers/));

  await user.click(await button("Pick what to practise from Year 3 English"));
  expect(await screen.findByText("Pick up to 3 things from Year 3 English.")).toBeVisible();
  await user.click(await goalBox(FIRST.code));
  await user.click(await button("Done"));
  await user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(asks()).toMatchObject([{ subject: "english", goals: [FIRST.code] }]);
  expect(await screen.findByText(/^English for Year 3, Medium/)).toBeVisible();
});

test.each([
  ["it takes long", () => new Promise<never>(() => undefined)],
  ["it doesn't work", { status: 500, body: {} }],
])("until we know the other subjects, the one that's chosen is there: %s", async (_, answer) => {
  const { user } = openMaking(HERE, [{}], { [OFFERED]: answer });
  await user.click(await word("Maths"));
  expect(choices("Subject").getAllByRole("button")).toHaveLength(1);
  // That it's the only one would be a guess.
  expect(screen.queryByText("It's the only subject for now.")).toBeNull();
});

test("a subject that isn't offered any more: the page says so, and keeps their words", async () => {
  const first = openMaking(HERE, [{}], WITH_ENGLISH);
  await first.user.click(await word("Maths"));
  await first.user.click(await choices("Subject").findByRole("button", { name: "English" }));
  await first.user.type(await promptBox(), "Eggs for tea");
  expect(screen.queryByText(/^We can't make/)).toBeNull();
  first.unmount();

  const { user, asks } = openMaking(HERE, [{}], {
    "GET /api/syllabus/english?year=3": { status: 404, body: { detail: "It isn't ready yet." } },
  });
  expect(await screen.findByText(/^We can't make/)).toHaveTextContent(
    "We can't make English games right now. Tap “English” to choose another subject.",
  );
  await user.click(await word("English"));
  // The keyboard starts at the first one, because none of them is chosen.
  expect(choices("Subject").getByRole("button", { name: "Maths" })).toHaveFocus();
  expect(choices("Subject").getAllByRole("button")).toHaveLength(1);
  expect(screen.queryByText("It's the only subject for now.")).toBeNull();
  await user.click(choices("Subject").getByRole("button", { name: "Maths" }));
  expect(await sentence()).toMatch(/^Make a Maths game/);
  expect(screen.queryByText(/^We can't make/)).toBeNull();
  expect(await promptBox()).toHaveValue("Eggs for tea");
  await user.click(await button("Make this game"));
  await heading("Making a game for Aina");
  expect(asks()).toMatchObject([{ subject: "maths", goals: [], prompt: "Eggs for tea" }]);
});

test("the page says so too when that happens while they're writing", async () => {
  const { user } = openMaking(HERE, [{}], {
    ...WITH_ENGLISH,
    [OFFERED]: [offering("maths", "english"), offering("maths")],
  });
  await user.click(await word("Maths"));
  await user.click(await choices("Subject").findByRole("button", { name: "English" }));
  await user.type(await promptBox(), "Eggs for tea");
  lookAgain();
  expect(await screen.findByText(/^We can't make/)).toBeVisible();
  expect(await promptBox()).toHaveValue("Eggs for tea");
});
