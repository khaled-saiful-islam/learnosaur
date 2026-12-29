import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { GoalWords } from "./GoalWords";

/** The parts of these words that never break over two lines */
function kept(words: string) {
  const { container } = render(<GoalWords>{words}</GoalWords>);
  expect(container).toHaveTextContent(words, { normalizeWhitespace: false });
  return [...container.querySelectorAll(".whitespace-nowrap")].map((part) => part.textContent);
}

test.each([
  ["Eat 5/4 or 1 1/4 of an egg", ["1 1/4"]],
  ["Sleep for 1.5 hours or 1 h 30 min", ["1.5 hours", "1 h 30 min"]],
  ["Wake up at 3 o'clock, by a 12-hour or 24-hour sun", ["3 o'clock", "12-hour", "24-hour"]],
  ["Lay 36 eggs, which is 6 × 6, or 4 × 4 × 4", ["6 × 6", "4 × 4 × 4"]],
  ["Walk 10,000 cm or 100 m", ["10,000 cm", "100 m"]],
])("a number stays with its fraction or its unit: %s", (words, parts) => {
  expect(kept(words)).toEqual(parts);
});

test.each([
  "Count to 100 in twos",
  "Know the 1, 2, 5 and 10 times tables",
  "Find 3 mice in a two-part nest",
  "Follow a trail",
])("other words break where they like: %s", (words) => {
  expect(kept(words)).toEqual([]);
});
