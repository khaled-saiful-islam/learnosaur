import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { comeBackTo, idOf } from "./comeBackTo";

const SCREEN = 800;
const moves: string[] = [];

beforeEach(() => {
  moves.length = 0;
  vi.stubGlobal("innerHeight", SCREEN);
  vi.stubGlobal("scrollTo", (_: number, y: number) => moves.push(`to ${String(y)}`));
  Element.prototype.scrollIntoView = function (how) {
    moves.push(`${this.tagName} ${typeof how === "object" ? (how.block ?? "") : ""}`);
  };
});

/** A goal whose line ends this far from the top of the page */
function show(bottom: number) {
  render(
    <ul>
      <li>
        <a id={idOf("3Nc.02")} href="/make">
          Make a game
        </a>
      </li>
    </ul>,
  );
  screen.getByRole("listitem").getBoundingClientRect = () => new DOMRect(0, bottom - 90, 300, 90);
}

test("a goal on the first screen: from the top of the page, with the focus on its button", () => {
  show(SCREEN);
  comeBackTo({ code: "3Nc.02", isNext: true });
  expect(screen.getByRole("link")).toHaveFocus();
  expect(moves).toEqual(["to 0"]);
});

test("one further down: all of its line in the middle, so nothing that's held covers it", () => {
  show(SCREEN + 1);
  comeBackTo({ code: "3Nc.02", isNext: false });
  expect(screen.getByRole("link")).toHaveFocus();
  expect(moves).toEqual(["to 0", "LI center"]);
});

test("a goal that isn't there any more moves nothing", () => {
  show(SCREEN);
  comeBackTo({ code: "9Zz.99", isNext: true });
  expect(document.body).toHaveFocus();
  expect(moves).toEqual([]);
});
