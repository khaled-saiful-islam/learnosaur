import { screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { changed, gameOf, inTheList, box, openGame, press, title } from "../../test/changing";
import { AINA, DANISH } from "../../test/family";

const GAME = gameOf("quick", { title: "Meadow sprint" });
const DELETE = "DELETE /api/games/g1";
const LISTED = { ...GAME, content: undefined };
const RESULTS =
  /Its stars are deleted too, but what was practised with it still counts\. You can't undo this\./;
/** A name is in an element of its own, so look at the whole sentence. */
const sentence = (words: RegExp) =>
  screen.getByText((_, element) => element?.tagName === "P" && words.test(element.textContent));
const question = () => screen.findByRole("heading", { name: "Delete “Meadow sprint”?" });

beforeEach(() => {
  sessionStorage.clear();
});

test("deleting asks first, says who has it, and can be left alone", async () => {
  const both = { ...GAME, shared_with: [AINA.id, DANISH.id] };
  const { user, sent } = openGame("/game#g1", both);
  await user.click(await press("Delete this game"));
  expect(await question()).toHaveFocus();
  expect(sentence(/^Aina and Danish have it now/)).toBeVisible();
  expect(screen.getByText(RESULTS)).toBeVisible();
  await user.click(await press("Keep it"));
  expect(await press("Delete this game")).toHaveFocus();
  expect(sent.some(({ route }) => route.startsWith("DELETE"))).toBe(false);
});

test("then the parent is at home, without the egg, and reads that it's gone", async () => {
  const { user, sent } = openGame("/parent", GAME, {
    "GET /api/games": [{ body: [LISTED] }, { body: [] }],
    [DELETE]: { status: 204 },
  });
  await user.click(await screen.findByRole("link", { name: /Meadow sprint/ }));
  await user.click(await press("Delete this game"));
  expect(sentence(/^Aina has it now/)).toBeVisible();
  await user.click(await press("Delete it"));
  expect(await title("What will they play next?")).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Meadow sprint is deleted.");
  expect(screen.getByRole("status")).toHaveFocus();
  expect(screen.queryByRole("link", { name: /Meadow sprint/ })).not.toBeInTheDocument();
  expect(sent.filter(({ route }) => route === DELETE)).toHaveLength(1);
  // It's old news once they go on.
  await user.click(await press(/Danish/));
  expect(screen.queryByText("Meadow sprint is deleted.")).not.toBeInTheDocument();
});

test("a game that nobody has can still have results", async () => {
  const { user } = openGame("/game#g1", { ...GAME, shared_with: [] });
  await user.click(await press("Delete this game"));
  expect(await screen.findByText(/It isn't in a nest now/)).toBeVisible();
  expect(screen.getByText(RESULTS)).toBeVisible();
});

test("if someone was faster, it's gone all the same", async () => {
  const { user } = openGame("/game#g1", GAME, {
    [DELETE]: { status: 404, body: { detail: "We can't find that game." } },
  });
  await user.click(await press("Delete this game"));
  await user.click(await press("Delete it"));
  expect(await title("What will they play next?")).toBeVisible();
  expect(window.location.pathname).toBe("/parent");
});

test("if it doesn't work it says why, and the game is still there", async () => {
  const { user } = openGame("/game#g1", GAME, { [DELETE]: { status: 500, body: {} } });
  await user.click(await press("Delete this game"));
  await user.click(await press("Delete it"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
  await user.click(await press("Keep it"));
  expect(await inTheList("7 + 8")).toBeDefined();
});

test("a change that wasn't saved goes with its game", async () => {
  const { user } = openGame("/game/change#g1/i1", GAME, { [DELETE]: { status: 204 } });
  await user.type(await box("Answer 1"), "0");
  await user.click(await press("Back to the game"));
  await user.click(await press("Delete this game"));
  await user.click(await press("Delete it"));
  await waitFor(() => {
    expect(window.location.pathname).toBe("/parent");
  });
  expect(sessionStorage.getItem("learnosaur-changes-1")).toBe("{}");
});

test("a game made before Phase 4 has no goals or prompt, and everything works", async () => {
  const old = { ...GAME, goals: [], prompt: null };
  const { user } = openGame("/game#g1", changed(old, "i1", { goal: null }));
  expect(screen.queryByText("What it practises")).not.toBeInTheDocument();
  await user.click((await inTheList("7 + 8")).getByRole("link", { name: /Change it/ }));
  await user.type(await box("The question"), " = ?");
  await user.click(await press("Save"));
  expect((await inTheList("7 + 8 = ?")).getByRole("status")).toHaveTextContent("Saved.");
});
