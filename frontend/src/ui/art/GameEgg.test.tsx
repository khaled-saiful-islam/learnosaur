import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Subject } from "../../features/games/content";
import { PaintedEgg } from "./Egg";
import { GameEgg } from "./GameEgg";
import { GoldenEgg } from "./GoldenEgg";
import { SHELLS } from "./shells";

const SUBJECTS: Subject[] = ["maths", "english", "science", "computing", "humanities"];

/** What the browser draws, without the names that React makes up for each egg */
const drawn = (egg: React.ReactNode) => {
  const { container, unmount } = render(egg);
  const html = container.innerHTML.replace(/_r_\w+_/g, "");
  const picture = container.querySelector("[data-picture]");
  const found = { html, picture: picture?.innerHTML, says: picture?.getAttribute("data-picture") };
  unmount();
  return found;
};

test("every subject has a colour, a pattern and a picture of its own", () => {
  const eggs = SUBJECTS.map((subject) => drawn(<GameEgg subject={subject} />));
  expect(new Set(eggs.map(({ picture }) => picture)).size).toBe(5);
  expect(eggs.map(({ says }) => says)).toEqual(["sums", "letters", "flask", "robot", "globe"]);
  expect(new Set(SUBJECTS.map((subject) => SHELLS[subject].base)).size).toBe(5);
  expect(new Set(SUBJECTS.map((subject) => SHELLS[subject].Band)).size).toBe(5);
});

test("a harder level has more paint, and the picture stays the same", () => {
  for (const subject of SUBJECTS) {
    const easy = drawn(<GameEgg subject={subject} level="easy" />);
    const medium = drawn(<GameEgg subject={subject} level="medium" />);
    const advanced = drawn(<GameEgg subject={subject} level="advanced" />);
    expect(new Set([easy.html, medium.html, advanced.html]).size).toBe(3);
    expect(new Set([easy.picture, medium.picture, advanced.picture]).size).toBe(1);
  }
});

test("a word on the shell takes the picture's place", () => {
  const egg = drawn(<GameEgg subject="maths" label="24" />);
  expect(egg.picture).toBeUndefined();
  expect(egg.html).toContain("24");
});

test("while a game is made, its egg is painted as the subject's own, and the picture comes last", () => {
  const steps = [0, 1, 2, 3].map((painted) =>
    drawn(<PaintedEgg painted={painted} hatched={false} subject="science" />),
  );
  expect(steps.map(({ says }) => says)).toEqual([undefined, undefined, undefined, "flask"]);
  expect(steps[3]?.picture).toBe(drawn(<GameEgg subject="science" />).picture);
  // Before a subject is chosen, such as on the sign-up page, it's the app's own flower.
  expect(drawn(<PaintedEgg painted={3} hatched={false} />).says).toBe("flower");
});

test("the golden egg is cracked from one side to the other, on the lid and on the cup", () => {
  const { container } = render(<GoldenEgg />);
  const cracks = [...container.querySelectorAll("[data-crack] path")];
  expect(cracks).toHaveLength(2);
  for (const crack of cracks) {
    const across = [...(crack.getAttribute("d") ?? "").matchAll(/[ML](-?\d+) /g)].map(([, x]) =>
      Number(x),
    );
    // The shell is 100 wide. In between it goes up and down all the way.
    expect(Math.min(...across)).toBeLessThan(0);
    expect(Math.max(...across)).toBeGreaterThan(100);
    expect(across.length).toBeGreaterThan(9);
  }
});
