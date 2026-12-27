import { fireEvent } from "@testing-library/react";

/**
 * What browsers do when they fill in a password they've saved. They all say it differently, and
 * none of them says that someone typed it. jsdom can't do this itself.
 */
export const WAYS_TO_FILL_IN: [browser: string, happened: () => Event][] = [
  ["Chrome and Safari", () => new Event("input", { bubbles: true })],
  ["Firefox", () => new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" })],
  ["others", () => new Event("change", { bubbles: true })],
];

export function browserFillsIn(
  field: HTMLElement,
  text: string,
  happened = WAYS_TO_FILL_IN[0]?.[1],
) {
  // Set it as a browser does, without React noticing before the event.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, text);
  if (happened) fireEvent(field, happened());
}
