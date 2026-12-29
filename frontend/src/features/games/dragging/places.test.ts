import { afterEach, expect, test } from "vitest";
import { landingIn, placeUnder } from "./places";

const boxed = (element: Element, box: DOMRect) => {
  element.getBoundingClientRect = () => box;
  return element;
};
const EGG = { x: 300, y: 200, width: 100, height: 130 };

test("an egg lands in the place that's kept for it", () => {
  const nest = boxed(document.createElement("button"), new DOMRect(0, 0, 500, 400));
  const spot = document.createElement("span");
  spot.dataset.landing = "";
  nest.append(boxed(spot, new DOMRect(40, 90, 60, 78)));
  expect(landingIn(nest, EGG)).toEqual(new DOMRect(40, 90, 60, 78));
});

test("on a wide shelf it lands where it was let go, as large as it was", () => {
  const shelf = boxed(document.createElement("section"), new DOMRect(0, 0, 1600, 500));
  expect(landingIn(shelf, EGG)).toEqual(new DOMRect(250, 135, 100, 130));
});

afterEach(() => {
  document.body.replaceChildren();
});
const place = (id: string, box: DOMRect, on: Element = document.body) => {
  const element = document.createElement("div");
  element.dataset.place = id;
  on.append(boxed(element, box));
};

test("an egg goes where it's nearest, because on a phone the nests stand close together", () => {
  place("aina", new DOMRect(0, 0, 100, 100));
  place("danish", new DOMRect(110, 0, 100, 100));
  const under = (x: number, y = 50) => placeUnder([{ x, y }], ["aina", "danish"])?.place;
  expect(under(50)).toBe("aina");
  expect(under(112)).toBe("danish");
  // Between them, and just outside
  expect(under(103)).toBe("aina");
  expect(under(108)).toBe("danish");
  expect(under(222)).toBe("danish");
  expect(under(240)).toBeUndefined();
});

test("the bar lies over the page, so what's on it comes first", () => {
  place("aina", new DOMRect(0, 0, 400, 400));
  const bar = document.createElement("div");
  bar.dataset.nestBar = "";
  document.body.append(bar);
  place("danish", new DOMRect(0, 300, 100, 100), bar);
  expect(placeUnder([{ x: 50, y: 350 }], ["aina", "danish"])?.place).toBe("danish");
  expect(placeUnder([{ x: 50, y: 100 }], ["aina", "danish"])?.place).toBe("aina");
});
