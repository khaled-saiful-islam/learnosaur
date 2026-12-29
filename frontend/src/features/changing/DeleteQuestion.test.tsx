import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { box, gameOf, inTheList, openGame, press, title, waiting } from "../../test/changing";
import { questionsIn } from "../games/questions";

const GAME = gameOf("quick", { title: "Meadow sprint" });
const DELETE = "DELETE /api/games/g1/items/*";
const [FIRST, SECOND] = questionsIn(GAME.content);
const LAST = questionsIn(GAME.content).at(-1);
const LEFT = `Deleted. ${String(questionsIn(GAME.content).length - 1)} questions left.`;
const ASKS = /^A child who's playing now still finishes with it\.$/;
const NEEDED =
  "A game needs at least 6 questions. Delete the whole game instead, or change this one.";

beforeEach(() => {
  sessionStorage.clear();
});

const theList = () => screen.findByRole("list", { name: "Questions and answers" });
const howMany = async () => within(await theList()).getAllByRole("listitem").length;
const deleteIn = async (words: string) =>
  (await inTheList(words)).getByRole("button", { name: `Delete: ${words}` });

test("it asks once, in its place, and can be left alone", async () => {
  const { user, deleted } = openGame("/game#g1", GAME);
  await user.click(await deleteIn("7 + 8"));
  const line = await inTheList("7 + 8");
  expect(line.getByText(ASKS)).toHaveFocus();
  expect(line.getByText(ASKS)).toHaveTextContent(/^Delete this question\? A child/);
  // The question and its answer are still there to read.
  expect(line.getByText("Answer: 15")).toBeVisible();
  expect(line.queryByRole("link", { name: /Change it/ })).not.toBeInTheDocument();
  // Only this one asks.
  expect(screen.getAllByRole("button", { name: "Delete it" })).toHaveLength(1);
  await user.click(line.getByRole("button", { name: "Keep it" }));
  expect(await deleteIn("7 + 8")).toHaveFocus();
  expect(line.getByRole("link", { name: /Change it/ })).toBeVisible();
  expect(deleted()).toEqual([]);
});

test("then it's gone, and the next one is in its place with the news", async () => {
  const { user, deleted } = openGame("/game#g1", GAME);
  const before = await howMany();
  await user.click(await deleteIn("7 + 8"));
  await user.click(await press("Delete it"));
  const next = await inTheList(SECOND?.ask ?? "");
  expect(next.getByRole("status")).toHaveTextContent(LEFT);
  expect(next.getByText(SECOND?.ask ?? "")).toHaveFocus();
  expect(next.getByText(SECOND?.ask ?? "")).toHaveAccessibleDescription(LEFT);
  expect(await howMany()).toBe(before - 1);
  expect(within(await theList()).queryByText("7 + 8")).not.toBeInTheDocument();
  expect(deleted()).toEqual([FIRST?.id]);

  // Another one, from the same place. The news is about the last one only.
  await user.click(await deleteIn(SECOND?.ask ?? ""));
  await user.click(await press("Delete it"));
  await waitFor(() => {
    expect(screen.getAllByText(/^Deleted\./).map((it) => it.textContent)).toEqual([
      `Deleted. ${String(before - 2)} questions left.`,
    ]);
  });
  const third = questionsIn(GAME.content)[2]?.ask ?? "";
  expect((await inTheList(third)).getByText(third)).toHaveFocus();
});

test("after the last one, the one before it has the news", async () => {
  const { user } = openGame("/game#g1", GAME);
  await user.click(await deleteIn(LAST?.ask ?? ""));
  await user.click(await press("Delete it"));
  const before = questionsIn(GAME.content).at(-2)?.ask ?? "";
  expect((await inTheList(before)).getByRole("status")).toHaveTextContent(LEFT);
  expect((await inTheList(before)).getByText(before)).toHaveFocus();
});

test("a question the game needs stays, and the parent reads why where they pressed", async () => {
  const { user } = openGame("/game#g1", GAME, {
    [DELETE]: { status: 409, body: { detail: NEEDED } },
  });
  await user.click(await deleteIn("7 + 8"));
  await user.click(await press("Delete it"));
  const line = await inTheList("7 + 8");
  expect(line.getByRole("alert")).toHaveTextContent(NEEDED);
  // They can change it instead, so both buttons are back.
  expect(line.getByRole("link", { name: /Change it/ })).toBeVisible();
  expect(await deleteIn("7 + 8")).toHaveFocus();
  await user.click(await deleteIn("7 + 8"));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(line.getByText(ASKS)).toHaveFocus();
});

test("without internet it says so, and they can try once more", async () => {
  const { user, remove } = openGame("/game#g1", GAME, {
    [DELETE]: [{ status: 500, body: {} }, () => ({ body: remove() })],
  });
  await user.click(await deleteIn("7 + 8"));
  await user.click(await press("Delete it"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
  expect(screen.getByText(ASKS)).toBeVisible();
  await user.click(await press("Delete it"));
  expect((await inTheList(SECOND?.ask ?? "")).getByRole("status")).toHaveTextContent(LEFT);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the news is old once they've been somewhere else", async () => {
  const { user } = openGame("/game#g1", GAME);
  await user.click(await deleteIn("7 + 8"));
  await user.click(await press("Delete it"));
  await user.click((await inTheList(SECOND?.ask ?? "")).getByRole("link", { name: /Change it/ }));
  await user.click(await press("Back to the game"));
  expect(await title("Meadow sprint")).toBeVisible();
  await theList();
  expect(screen.queryByText(LEFT)).not.toBeInTheDocument();
});

test("what they were changing in it is forgotten", async () => {
  const { user } = openGame("/game/change#g1/i1", GAME);
  await user.type(await box("Answer 1"), "0");
  await user.click(await press("Back to the game"));
  expect((await inTheList("7 + 8")).getByRole("status")).toHaveTextContent("You started changing");
  await user.click(await deleteIn("7 + 8"));
  await user.click(await press("Delete it"));
  await inTheList(SECOND?.ask ?? "");
  await waitFor(() => {
    expect(sessionStorage.getItem("learnosaur-changes-1")).toBe("{}");
  });
});

test("a check that's still under way doesn't bring it back", async () => {
  const check = waiting<{ status: number; body: object }>();
  const { user } = openGame("/game/change#g1/i1", GAME, {
    "PUT /api/games/g1/items/*": check.reply,
  });
  await user.type(await box("Answer 1"), "0");
  await user.click(await press("Save"));
  await user.click(await press("Back to the game"));
  expect((await inTheList("7 + 8")).getByRole("status")).toHaveTextContent("We're checking");
  await user.click(await deleteIn("7 + 8"));
  await user.click(await press("Delete it"));
  await inTheList(SECOND?.ask ?? "");
  await check.answer({ status: 404, body: { detail: "We can't find that question." } });
  expect(within(await theList()).queryByText("7 + 8")).not.toBeInTheDocument();
  expect(sessionStorage.getItem("learnosaur-changes-1")).toBe("{}");
});

test("it can also be deleted from its own page, which then leads back to the game", async () => {
  const { user, deleted } = openGame("/game#g1", GAME);
  await user.click((await inTheList("7 + 8")).getByRole("link", { name: /Change it/ }));
  await user.type(await box("Answer 1"), "0");
  await user.click(await press("Delete this question"));
  expect(screen.getByText(ASKS)).toHaveFocus();
  await user.click(await press("Keep it"));
  expect(await press("Delete this question")).toHaveFocus();
  expect(await box("Answer 1")).toHaveValue("140");

  await user.click(await press("Delete this question"));
  await user.click(await press("Delete it"));
  expect(await title("Meadow sprint")).toBeVisible();
  const next = await inTheList(SECOND?.ask ?? "");
  expect(next.getByRole("status")).toHaveTextContent(LEFT);
  expect(next.getByText(SECOND?.ask ?? "")).toHaveFocus();
  expect(deleted()).toEqual(["i1"]);
  expect(sessionStorage.getItem("learnosaur-changes-1")).toBe("{}");
});

test("while its change is being checked, its own page doesn't delete it", async () => {
  const check = waiting<{ status: number; body: object }>();
  const { user, deleted } = openGame("/game/change#g1/i1", GAME, {
    "PUT /api/games/g1/items/*": check.reply,
  });
  await user.type(await box("Answer 1"), "0");
  await user.click(await press("Save"));
  await user.click(await press("Delete this question"));
  expect(screen.queryByText(ASKS)).not.toBeInTheDocument();
  await check.answer({ status: 422, body: { detail: "That answer isn't right." } });
  await user.click(await press("Delete this question"));
  expect(screen.getByText(ASKS)).toBeVisible();
  expect(deleted()).toEqual([]);
});

test.each(["sort", "match", "order", "spot"] as const)(
  "every kind of game can lose one: %s",
  async (type) => {
    const game = gameOf(type);
    const all = questionsIn(game.content);
    const { user, deleted } = openGame("/game#g1", game);
    const third = within(await theList()).getAllByRole("listitem")[2] as HTMLElement;
    await user.click(within(third).getByRole("button", { name: /^Delete/ }));
    await user.click(await press("Delete it"));
    expect(
      await screen.findByText(`Deleted. ${String(all.length - 1)} questions left.`),
    ).toBeVisible();
    expect(deleted()).toEqual([all[2]?.id]);
  },
);

test("an older game says that a child gets twelve of its questions each time", async () => {
  openGame("/game#g1", GAME);
  expect(await screen.findByText(/^Children don't see this page/)).toHaveTextContent(
    "Children don't see this page. Each time they play, they get 12 of these 24 questions.",
  );
});

test("a game of twelve says nothing about it", async () => {
  openGame("/game#g1", gameOf("spot"));
  expect(await screen.findByText(/^Children don't see this page/)).toHaveTextContent(
    /^Children don't see this page\.$/,
  );
});
