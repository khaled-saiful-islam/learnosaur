import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Bloom } from "./Bloom";

const drawn = (kind: number, petals: number) => {
  const { container, unmount } = render(<Bloom kind={kind} petals={petals} />);
  const shapes = [...container.querySelectorAll("[data-petal]")];
  const html = container.innerHTML;
  unmount();
  return { shapes, html };
};

test("a flower has exactly as many petals as it's told, each in its own direction", () => {
  for (let petals = 1; petals <= 15; petals++) {
    const { shapes } = drawn(petals, petals);
    const turns = new Set(shapes.map((petal) => petal.getAttribute("transform")));
    expect(turns.size).toBe(petals);
  }
});

test("18 flowers in a row all look different", () => {
  const flowers = Array.from({ length: 18 }, (_, kind) => drawn(kind, 5).html);
  expect(new Set(flowers).size).toBe(18);
});
