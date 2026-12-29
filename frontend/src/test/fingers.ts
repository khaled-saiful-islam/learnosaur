import { createEvent, fireEvent } from "@testing-library/react";

/** A finger or a mouse, somewhere on the page */
export type Pointer = {
  by?: "touch" | "mouse";
  x: number;
  y: number;
  /** Which are down: the first one, unless it has just come up */ buttons?: number;
};

/** One pointer event. jsdom's own ones don't always say what touched the screen, or where. */
export function point(
  what: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel",
  on: Element | Window,
  { by = "touch", x, y, buttons = what === "pointerUp" ? 0 : 1 }: Pointer,
) {
  const event = createEvent[what](on, { button: 0, clientX: x, clientY: y, pointerId: 1 });
  for (const [key, value] of Object.entries({
    pointerType: by,
    isPrimary: true,
    clientX: x,
    clientY: y,
    buttons,
  }))
    Object.defineProperty(event, key, { value });
  fireEvent(on, event);
  return event;
}

type Swipe = { x: number; y?: number; by?: Pointer["by"]; end?: "pointerUp" | "pointerCancel" };

/** Down in the middle, this far to the side, and up again. */
export function swipe(on: Element, { x, y = 0, by = "touch", end = "pointerUp" }: Swipe) {
  const at = (part: number) => ({ by, x: 200 + x * part, y: 300 + y * part });
  point("pointerDown", on, at(0));
  for (const part of [0.2, 0.6, 1]) point("pointerMove", on, at(part));
  point(end, on, at(1));
}
