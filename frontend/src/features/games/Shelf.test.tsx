import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { swipe } from "../../test/fingers";
import type { ParentsGame } from "./games";
import { Shelf } from "./Shelf";

const game = (n: number): ParentsGame => ({
  id: `g${String(n)}`,
  title: `Game ${String(n)}`,
  type: "sort",
  subject: "maths",
  year: 3,
  level: "easy",
  shared_with: [],
});
/** The newest one is Game 1. */
const games = (count: number) => Array.from({ length: count }, (_, i) => game(i + 1));

/** jsdom has no sizes. This is as wide as the shelf is on a laptop: six games. */
let width = 1296;
beforeEach(() => {
  width = 1296;
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => width);
});

const shelf = (count: number, name = "waiting") => (
  <Shelf name={name} label="Waiting" games={games(count)} />
);
const titles = () =>
  within(screen.getByRole("list", { name: "Waiting" }))
    .getAllByRole("link")
    .map((link) => /Game \d+/.exec(link.textContent)?.[0]);
const upTo = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `Game ${String(from + i)}`);
const older = () => screen.getByRole("button", { name: "Older" });
const newer = () => screen.getByRole("button", { name: "Newer" });

test("one page has no arrows and no numbers", () => {
  render(shelf(6));
  expect(titles()).toEqual(upTo(1, 6));
  expect(screen.queryByRole("button", { name: /Older|Newer/ })).not.toBeInTheDocument();
  expect(screen.queryByText(/ of /)).not.toBeInTheDocument();
});

test("more games come page by page, and the arrows stop at the ends", async () => {
  const user = userEvent.setup();
  render(shelf(14));
  expect(titles()).toEqual(upTo(1, 6));
  expect(newer()).toHaveAttribute("aria-disabled", "true");
  await user.click(older());
  expect(titles()).toEqual(upTo(7, 12));
  expect(screen.getByRole("status")).toHaveTextContent("7 to 12 of 14");
  await user.click(older());
  expect(titles()).toEqual(upTo(13, 14));
  expect(screen.getByRole("status")).toHaveTextContent("13 to 14 of 14");
  expect(older()).toHaveAttribute("aria-disabled", "true");
  // It stays where it is, so the keyboard does too.
  expect(older()).toHaveFocus();
  await user.click(older());
  expect(titles()).toEqual(upTo(13, 14));
  await user.click(newer());
  expect(titles()).toEqual(upTo(7, 12));
  expect(newer()).toHaveFocus();
});

test("one game alone on its page isn't called 13 to 13", async () => {
  const user = userEvent.setup();
  render(shelf(13));
  await user.click(older());
  await user.click(older());
  expect(screen.getByRole("status")).toHaveTextContent("13 of 13");
});

test("when the last game on a page goes, the page before it shows", async () => {
  const user = userEvent.setup();
  const { rerender } = render(shelf(13));
  await user.click(older());
  await user.click(older());
  expect(titles()).toEqual(["Game 13"]);
  rerender(shelf(12));
  expect(titles()).toEqual(upTo(7, 12));
  rerender(shelf(6));
  expect(titles()).toEqual(upTo(1, 6));
  expect(older).toThrow();
});

test("whoever comes back finds the page they left, on each shelf its own", async () => {
  const user = userEvent.setup();
  window.history.replaceState({ inside: true }, "", "/parent#a1");
  const { unmount } = render(shelf(14));
  await user.click(older());
  // What the app itself remembers there is still there, and so is the address.
  expect(window.history.state).toMatchObject({ inside: true });
  expect(window.location.hash).toBe("#a1");
  unmount();
  const second = render(shelf(14));
  expect(titles()).toEqual(upTo(7, 12));
  second.unmount();
  render(shelf(14, "a1"));
  expect(titles()).toEqual(upTo(1, 6));
});

test("a new visit starts with the newest games", async () => {
  const user = userEvent.setup();
  const { unmount } = render(shelf(14));
  await user.click(older());
  unmount();
  window.history.pushState({ inside: true }, "", "/parent");
  render(shelf(14));
  expect(titles()).toEqual(upTo(1, 6));
});

test("on a phone there are two rows of two, and the same games stay after turning it", async () => {
  width = 350;
  const user = userEvent.setup();
  render(shelf(14));
  expect(titles()).toEqual(upTo(1, 4));
  await user.click(older());
  await user.click(older());
  expect(titles()).toEqual(upTo(9, 12));
});

test("a finger swipes to the next page, and not past the end", () => {
  width = 350;
  render(shelf(6));
  const list = screen.getByRole("list", { name: "Waiting" });
  swipe(list, { x: -120 });
  expect(titles()).toEqual(upTo(5, 6));
  swipe(list, { x: -120 });
  expect(titles()).toEqual(upTo(5, 6));
  swipe(list, { x: 120 });
  expect(titles()).toEqual(upTo(1, 4));
});

test.each([
  ["too short", { x: -30 }],
  ["more down than across", { x: -80, y: 140 }],
  ["taken away by the browser, to scroll", { x: -120, end: "pointerCancel" as const }],
  ["with a mouse", { x: -120, by: "mouse" as const }],
])("a move that's %s turns nothing", (_, move) => {
  width = 350;
  render(shelf(6));
  swipe(screen.getByRole("list", { name: "Waiting" }), move);
  expect(titles()).toEqual(upTo(1, 4));
});
