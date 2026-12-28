import { createEvent, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ignoreSecondTaps } from "./secondTap";

const pressed = vi.fn<(name: string) => void>();
let stop = () => {};

beforeEach(() => {
  vi.useFakeTimers();
  pressed.mockClear();
  stop = ignoreSecondTaps(document);
});
afterEach(() => {
  stop();
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** Put a control on the page, 60 by 60, with its left edge at `left`. */
function add(name: string, left = 80, tag: "button" | "input" = "button") {
  const control = document.createElement(tag);
  control.addEventListener("click", () => {
    pressed(name);
  });
  place(control, left);
  if (tag === "button") document.body.append(control);
  // Something to pick always sits inside its label.
  else document.body.appendChild(document.createElement("label")).append(control);
  return control;
}
function place(control: Element, left: number) {
  control.getBoundingClientRect = () => new DOMRect(left, 80, 60, 60);
}
/** `at` is when the finger came down. A slow page may only get to it later. */
function tap(control: Element, x = 100, at = performance.now()) {
  const event = createEvent.click(control, { clientX: x, clientY: 100, detail: 1 });
  Object.defineProperty(event, "timeStamp", { value: at });
  fireEvent(control, event);
}

test("the second tap of a double tap doesn't press what has just appeared there", () => {
  tap(add("Delete"));
  tap(add("Delete Aina"), 108);
  tap(add("Something else"));
  expect(pressed.mock.calls).toEqual([["Delete"]]);
});

test("nor something to pick that has just appeared there", () => {
  tap(add("Change details"));
  tap(add("Triceratops", 80, "input"));
  expect(pressed.mock.calls).toEqual([["Change details"]]);
});

test("nor a button that was somewhere else until the page moved", () => {
  const account = add("Delete account", 400);
  tap(add("Cancel"));
  place(account, 80);
  tap(account);
  expect(pressed.mock.calls).toEqual([["Cancel"]]);
});

test("nor when the page is so slow that it only gets to the second tap much later", () => {
  const start = performance.now();
  tap(add("Delete"), 100, start);
  vi.advanceTimersByTime(900);
  tap(add("Delete Aina"), 100, start + 150);
  expect(pressed.mock.calls).toEqual([["Delete"]]);
});

test("a tap a moment later does press it", () => {
  tap(add("Delete"));
  vi.advanceTimersByTime(600);
  tap(add("Delete Aina"));
  expect(pressed).toHaveBeenLastCalledWith("Delete Aina");
});

test.each(["button", "input"] as const)(
  "quick taps close to the edge between two %ss all count",
  (tag) => {
    const [one, two] = [add("1", 45, tag), add("2", 110, tag)];
    tap(one);
    tap(one);
    tap(two, 112);
    expect(pressed.mock.calls).toEqual([["1"], ["1"], ["2"]]);
  },
);

test("a label still ticks its own box", () => {
  const box = add("I agree", 200, "input");
  box.id = "agree";
  const label = document.body.appendChild(document.createElement("label"));
  label.htmlFor = "agree";
  tap(label);
  tap(box);
  // Once because the browser passes the label's tap on, and once for the tap on the box.
  expect(pressed.mock.calls).toEqual([["I agree"], ["I agree"]]);
});

test("a new button somewhere else can be pressed straight away", () => {
  tap(add("Delete"));
  tap(add("Keep Aina", 180), 200);
  expect(pressed).toHaveBeenLastCalledWith("Keep Aina");
});

test("typing in between means it isn't a double tap", () => {
  tap(add("Sign out"));
  const field = document.body.appendChild(document.createElement("input"));
  fireEvent.input(field, { target: { value: "mum@mail.com" } });
  tap(add("Sign in"));
  expect(pressed).toHaveBeenLastCalledWith("Sign in");
});

test("a key press is never held back, even if the browser gives it a place", () => {
  tap(add("Delete"));
  fireEvent.click(add("Keep Aina"), { clientX: 100, clientY: 100, detail: 0 });
  expect(pressed).toHaveBeenLastCalledWith("Keep Aina");
});
