import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  box,
  changed,
  comeBack,
  gameOf,
  inTheList,
  itemIn,
  openGame,
  press,
  title,
  waiting,
} from "../../test/changing";
import { LET_IN, me } from "../../test/server";

const QUICK = gameOf("quick");
const MATCH = gameOf("match");
const SAVE = "PUT /api/games/g1/items/*";
/** The first question is 7 + 8: 14, 15 or 16. */
const FIRST = "/game/change#g1/i1";
const NOT_RIGHT = {
  status: 422,
  body: { detail: "That answer isn't right. Look at it once more." },
};

beforeEach(() => {
  sessionStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

const says = (words: string | RegExp) =>
  waitFor(() => {
    expect(screen.getAllByRole("status").map((it) => it.textContent)).toContainEqual(
      expect.stringMatching(words),
    );
  });
const alert = async (words: string | RegExp) => {
  expect(await screen.findByRole("alert")).toHaveTextContent(words);
};

test("a parent changes a question from the list, and lands on it when it's saved", async () => {
  const { user, saves, insteadOf } = openGame("/game#g1", QUICK);
  await user.click((await inTheList("7 + 8")).getByRole("link", { name: /Change it/ }));
  expect(await title("Change this question")).toHaveFocus();
  expect(await box("The question")).toHaveValue("7 + 8");
  expect(await box("Answer 1")).toHaveValue("14");
  expect(screen.getByRole("radio", { name: "Right answer: 15" })).toBeChecked();
  expect(await box("Why is it right?")).toHaveValue("Double 7 is 14, and one more is 15.");

  await user.clear(await box("The question"));
  await user.type(await box("The question"), "7 + 9");
  await user.click(screen.getByRole("radio", { name: "Right answer: 16" }));
  await user.clear(await box("Why is it right?"));
  await user.type(await box("Why is it right?"), "Double 7 is 14, and two more is 16.");
  await user.click(await press("Save"));

  expect(await title(QUICK.title)).toBeVisible();
  const line = await inTheList("7 + 9");
  expect(line.getByRole("status")).toHaveTextContent("Saved.");
  expect(line.getByText("7 + 9")).toHaveFocus();
  expect(saves()).toEqual([
    {
      ...itemIn(QUICK, "i1"),
      ask: "7 + 9",
      answer: 2,
      why: "Double 7 is 14, and two more is 16.",
    },
  ]);
  expect(insteadOf()).toEqual([itemIn(QUICK, "i1")]);
});

test("both halves of a pair can change, and it stays on its own table", async () => {
  const game = changed(MATCH, "i1", { table: 2 });
  const { user, saves } = openGame("/game/change#g1/i1", game);
  await user.clear(await box("Top half"));
  await user.type(await box("Top half"), "3 × 5");
  await user.clear(await box("Bottom half"));
  await user.type(await box("Bottom half"), "15");
  await user.click(await press("Save"));
  expect(await title(MATCH.title)).toBeVisible();
  expect(saves()).toEqual([{ ...itemIn(game, "i1"), left: "3 × 5", right: "15", table: 2 }]);
});

test("a wrong answer isn't saved, and what they wrote stays", async () => {
  const { user, saves, save } = openGame(FIRST, QUICK, {
    [SAVE]: [NOT_RIGHT, () => ({ body: save() })],
  });
  await user.click(await screen.findByRole("radio", { name: "Right answer: 14" }));
  await user.type(await box("Why is it right?"), " Really.");
  await user.click(await press("Save"));
  await alert("That answer isn't right. Look at it once more.");
  expect(screen.getByRole("radio", { name: "Right answer: 14" })).toBeChecked();
  expect(await box("Why is it right?")).toHaveValue("Double 7 is 14, and one more is 15. Really.");

  await user.click(screen.getByRole("radio", { name: "Right answer: 15" }));
  // It's about what they had before, so it goes.
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await user.click(await press("Save"));
  expect(await title(QUICK.title)).toBeVisible();
  expect(saves()).toHaveLength(2);
});

test("an empty box is found before anything is sent", async () => {
  const { user, saves } = openGame(FIRST, QUICK);
  const second = await box("Answer 2");
  await user.clear(second);
  expect(second).toBeValid();
  await user.click(await press("Save"));
  expect(second).toBeInvalid();
  expect(second).toHaveAccessibleDescription("Write something here.");
  expect(second).toHaveFocus();
  expect(saves()).toEqual([]);
});

test("words that are too long say so while they're typed", async () => {
  const { user } = openGame(FIRST, QUICK);
  const question = await box("The question");
  await user.clear(question);
  await user.click(question);
  await user.paste("a".repeat(82));
  expect(question).toBeInvalid();
  expect(question).toHaveAccessibleDescription("That's 2 letters too long.");
});

test("a pasted line break becomes a space, and Enter doesn't make one", async () => {
  const { user } = openGame(FIRST, QUICK);
  const question = await box("The question");
  await user.clear(question);
  await user.click(question);
  await user.paste("7 + 8\r\n= ?");
  await user.keyboard("{Enter}");
  expect(question).toHaveValue("7 + 8 = ?");
});

test("without a change there's nothing to check", async () => {
  const { user, saves } = openGame(FIRST, QUICK);
  await user.type(await box("The question"), "  ");
  await user.click(await press("Save"));
  expect(await title(QUICK.title)).toBeVisible();
  expect(screen.queryByText(/isn't saved/)).not.toBeInTheDocument();
  expect(saves()).toEqual([]);
});

test("they can put it back as it was", async () => {
  const { user } = openGame(FIRST, QUICK);
  await user.type(await box("Answer 1"), "4");
  await user.click(await press("Put it back as it was"));
  expect(await box("Answer 1")).toHaveValue("14");
  await user.click(await press("Back to the game"));
  expect((await inTheList("7 + 8")).queryByText(/isn't saved/)).not.toBeInTheDocument();
});

test("leaving with something unsaved keeps it, and says so", async () => {
  const first = openGame(FIRST, QUICK);
  await first.user.type(await box("Answer 1"), "0");
  await first.user.click(await press("Back to the game"));
  expect((await inTheList("7 + 8")).getByText(/It isn't saved yet/)).toBeVisible();
  // The whole page is loaded again.
  first.unmount();
  const { user, saves } = openGame("/game#g1", QUICK);
  await user.click((await inTheList("7 + 8")).getByRole("link", { name: /Go on/ }));
  expect(await box("Answer 1")).toHaveValue("140");
  expect(saves()).toEqual([]);
});

test("looking again for the newest version doesn't touch what they're writing", async () => {
  const { user, elsewhere } = openGame(FIRST, QUICK);
  await user.type(await box("The question"), " = ?");
  elsewhere("i2", { why: "Another question changed." });
  await comeBack();
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
  expect(screen.queryByText(/Someone else/)).not.toBeInTheDocument();
});

test("a question nobody has touched here shows the newest version", async () => {
  const { elsewhere } = openGame(FIRST, QUICK);
  expect(await box("The question")).toHaveValue("7 + 8");
  elsewhere("i1", { ask: "8 + 7" });
  await comeBack();
  await waitFor(async () => {
    expect(await box("The question")).toHaveValue("8 + 7");
  });
});

test("if the other parent changed it too, nothing is saved until this one has chosen", async () => {
  const { user, saves, insteadOf, elsewhere } = openGame(FIRST, QUICK);
  await user.type(await box("The question"), " = ?");
  elsewhere("i1", { ask: "8 + 7", say: null });
  await user.click(await press("Save"));
  const theirs = within(await screen.findByRole("group", { name: /Someone else changed this/ }));
  expect(theirs.getByText("8 + 7")).toBeVisible();
  expect(saves()).toHaveLength(1);
  // Pressing Save again doesn't choose for them.
  await user.click(await press("Save"));
  expect(saves()).toHaveLength(1);

  await user.click(theirs.getByRole("button", { name: "Keep mine" }));
  expect(screen.queryByText(/Someone else/)).not.toBeInTheDocument();
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
  await user.click(await press("Save"));
  expect((await inTheList("7 + 8 = ?")).getByRole("status")).toHaveTextContent("Saved.");
  // Now it takes the place of what the other parent wrote, and the voice reads the new words.
  expect(insteadOf().at(-1)).toMatchObject({ ask: "8 + 7" });
  expect(saves().at(-1)).toMatchObject({ ask: "7 + 8 = ?", say: null });
});

test("a change nobody can see doesn't ask them anything", async () => {
  const { user, insteadOf, elsewhere } = openGame(FIRST, QUICK);
  await user.type(await box("Why is it right?"), " Yes.");
  // Someone changed the question, and changed it back. Only the voice lost its own words.
  elsewhere("i1", { say: null });
  await user.click(await press("Save"));
  expect((await inTheList("7 + 8")).getByRole("status")).toHaveTextContent("Saved.");
  expect(insteadOf().map(({ say }) => say)).toEqual(["7 plus 8", null]);
});

test("or they take the other parent's", async () => {
  const { user, elsewhere } = openGame(FIRST, QUICK);
  await user.type(await box("The question"), " = ?");
  elsewhere("i1", { ask: "8 + 7" });
  // It's there as soon as this page looks again.
  await comeBack();
  await user.click(await press("Use theirs"));
  expect(await box("The question")).toHaveValue("8 + 7");
  await user.click(await press("Save"));
  expect(await title(QUICK.title)).toBeVisible();
});

test("someone can also change it during the check", async () => {
  const { user, saves, elsewhere } = openGame(FIRST, QUICK, {
    [SAVE]: () => {
      elsewhere("i1", { ask: "8 + 7" });
      return { status: 409, body: { detail: "Someone changed this question a moment ago." } };
    },
  });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  expect(await screen.findByRole("group", { name: /Someone else changed this/ })).toBeVisible();
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
  expect(saves()).toHaveLength(1);
});

test("a reply that gets lost after saving still counts", async () => {
  const { user, saves, save } = openGame(FIRST, QUICK, {
    [SAVE]: () => {
      save();
      throw new TypeError("Failed to fetch");
    },
  });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  expect((await inTheList("7 + 8 = ?")).getByRole("status")).toHaveTextContent("Saved.");
  expect(saves()).toHaveLength(1);
});

test("a lost connection doesn't say it's saved, or that it isn't", async () => {
  const { user, elsewhere } = openGame(FIRST, QUICK, {
    [SAVE]: () => {
      throw new TypeError("Failed to fetch");
    },
  });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await alert(/we don't know if it's saved/);
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
  // The server went on, and then the internet came back.
  elsewhere("i1", { ask: "7 + 8 = ?" });
  await comeBack();
  expect((await inTheList("7 + 8 = ?")).getByRole("status")).toHaveTextContent("Saved.");
});

test("without the internet it isn't saved, and it says why", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const { user } = openGame(FIRST, QUICK, {
    [SAVE]: () => {
      throw new TypeError("Failed to fetch");
    },
  });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await alert("We can't reach Learnosaur. Check your internet and try again.");
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
});

test("during a check nothing can change, and it says what happens", async () => {
  const check = waiting<{ status: number; body: unknown }>();
  const { user, saves } = openGame(FIRST, QUICK, { [SAVE]: check.reply });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await says(/up to 45 seconds/);
  await says(/You can go back.*If it's right, we save it/);
  await user.type(await box("The question"), "!!");
  await user.click(screen.getByRole("radio", { name: "Right answer: 14" }));
  await user.click(await press("Checking…"));
  await check.answer(NOT_RIGHT);
  await alert("That answer isn't right.");
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
  expect(screen.getByRole("radio", { name: "Right answer: 15" })).toBeChecked();
  expect(saves()).toHaveLength(1);
});

test("whoever goes back during a check hears on the game's page that it's saved", async () => {
  const check = waiting<{ body: unknown }>();
  const { user, save } = openGame(FIRST, QUICK, { [SAVE]: check.reply });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await says(/You can go back/);
  await user.click(await press("Back to the game"));
  expect((await inTheList("7 + 8")).getByText(/We're checking your change/)).toBeVisible();
  // Nothing else on the page has to wait for it.
  expect(await press("Play it")).toHaveAttribute("aria-disabled", "false");
  await check.answer({ body: save() });
  await waitFor(async () => {
    expect((await inTheList("7 + 8 = ?")).getByRole("status")).toHaveTextContent("Saved.");
  });
  expect(window.location.pathname).toBe("/game");
});

test("or that it isn't, and why", async () => {
  const check = waiting<{ status: number; body: unknown }>();
  const { user } = openGame(FIRST, QUICK, { [SAVE]: check.reply });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await says(/You can go back/);
  await user.click(await press("Back to the game"));
  await check.answer(NOT_RIGHT);
  const line = await inTheList("7 + 8");
  expect(line.getByText(/We couldn't save your change/)).toBeVisible();
  await user.click(line.getByRole("link", { name: /See why/ }));
  await alert("That answer isn't right.");
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
});

test("coming back to the question during its check shows how it ends", async () => {
  const check = waiting<{ body: unknown }>();
  const { user, save, saves } = openGame(FIRST, QUICK, { [SAVE]: check.reply });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await user.click(await press("Back to the game"));
  await user.click((await inTheList("7 + 8")).getByRole("link", { name: /See it/ }));
  expect(await press("Checking…")).toBeVisible();
  await check.answer({ body: save() });
  expect((await inTheList("7 + 8 = ?")).getByRole("status")).toHaveTextContent("Saved.");
  expect(saves()).toHaveLength(1);
});

test("no check just now, or too many of them, says when to try again", async () => {
  const { user } = openGame(FIRST, QUICK, {
    [SAVE]: [
      { status: 503, body: { detail: "We can't check your change just now." } },
      {
        status: 429,
        body: { detail: "You've changed a lot of questions." },
        headers: { "Retry-After": "600" },
      },
    ],
  });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await alert("We can't check your change just now.");
  await user.click(await press("Save"));
  await alert("You've changed a lot of questions.");
  expect(screen.getByText(/You can save it (today|tomorrow) at \d/)).toBeVisible();
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
});

test("a refused box is named", async () => {
  const { user } = openGame(FIRST, QUICK, {
    [SAVE]: { status: 422, body: { detail: "Check these and try again.", fields: ["choices"] } },
  });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await alert("We can't use one of the answers. Change it and try again.");
});

test("a question that's gone, or a game that's gone, leads back", async () => {
  const { user } = openGame("/game/change#g1/i99", QUICK);
  await alert("We can't find that question.");
  await user.click(await press("Back to the game"));
  expect(await title(QUICK.title)).toBeVisible();
});

test("a parent who has to give the password again finds their words", async () => {
  const { user } = openGame(FIRST, QUICK, {
    "GET /api/me": [me("parent"), me("device"), me("parent")],
    "POST /api/parent-session": LET_IN,
    [SAVE]: { status: 401, body: { detail: "Sign in first." } },
  });
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  await user.type(await screen.findByLabelText("Your password"), "dino-eggs-42{Enter}");
  expect(await box("The question")).toHaveValue("7 + 8 = ?");
  // That was why it wasn't saved, and now it's old news.
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("it says what the question practises, and what a child who's playing sees", async () => {
  const goals = [{ code: "3Ni.04", words: "Add numbers in your head" }];
  openGame(FIRST, changed({ ...QUICK, goals }, "i1", { goal: "3Ni.04" }));
  expect(await screen.findByText(/Add numbers in your head/)).toBeVisible();
  expect(screen.getByText(/A child who's playing now/)).toBeVisible();
});
