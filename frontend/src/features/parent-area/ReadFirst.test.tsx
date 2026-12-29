import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { gameOf, openGame, press } from "../../test/changing";

const GAME = gameOf("quick", { title: "Meadow sprint" });
const NOTE = /^AI made this game\. Play it first and read the reasons too\./;

test("a parent reads that a Science game by AI can have a mistake, before they share it", async () => {
  openGame("/game#g1", { ...GAME, subject: "science", read_first: true, shared_with: [] });
  const play = await press("Play it");
  const note = screen.getByText(NOTE);
  expect(note).toHaveTextContent("Change or delete it before you share.");
  expect(note.compareDocumentPosition(play)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

test("no other game says so", async () => {
  openGame("/game#g1", GAME);
  await press("Play it");
  expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
});
