import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { App } from "../../App";
import { bankGame } from "../../test/bank";
import { AINA, DANISH } from "../../test/family";
import { fakeServer, me } from "../../test/server";

/** The way from the parent's home into the Games bank */

const NAME = /^Games bank\s*Ready-made games for every year$/;
const mine = (title: string, sharedWith: string[] = []) => ({
  ...bankGame(title),
  shared_with: sharedWith,
});
function open(games: ReturnType<typeof mine>[], family = [AINA, DANISH]) {
  window.history.replaceState(null, "", "/parent");
  fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: family },
    "GET /api/games": { body: games },
    "GET /api/bank?*": { body: { games: [], page: 1, pages: 1, total: 0 } },
  });
  render(<App />);
  return userEvent.setup();
}
const region = (name: string) => screen.findByRole("region", { name });

test("it stands beside the games that wait, and opens for the child whose nest is open", async () => {
  const user = open([mine("Silly sums")]);
  const waiting = await region("Waiting for a nest");
  expect(within(waiting).getByRole("link", { name: NAME })).toHaveAttribute(
    "href",
    `/bank#child=${AINA.id}`,
  );
  await user.click(await screen.findByRole("button", { name: /Danish.*Year 5/ }));
  await user.click(within(waiting).getByRole("link", { name: NAME }));
  expect(await screen.findByRole("heading", { level: 1, name: "Games bank" })).toBeVisible();
  expect(window.location.hash).toBe(`#child=${DANISH.id}`);
  await user.click(await screen.findByRole("button", { name: "Back to nests" }));
  expect(await region("Waiting for a nest")).toBeVisible();
});

test("when no game waits, the empty shelf leads there", async () => {
  open([mine("Silly sums", [AINA.id])]);
  const waiting = await region("Waiting for a nest");
  expect(within(waiting).getByText(/Every game is in a nest/)).toBeVisible();
  expect(within(waiting).getByRole("link", { name: NAME })).toBeVisible();
});

test("a family without games can start there", async () => {
  open([]);
  const start = await region("Or start with a ready-made game");
  expect(within(start).getByRole("link", { name: NAME })).toBeVisible();
});

test("without a child there's something else to do first", async () => {
  open([], []);
  expect(await screen.findByText("Who's going to play?")).toBeVisible();
  expect(screen.queryByRole("link", { name: NAME })).toBeNull();
});
