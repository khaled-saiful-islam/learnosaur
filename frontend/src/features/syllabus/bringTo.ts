import { prefersStillness } from "../../ui/stillness";

/**
 * Bring someone to one part of the page. The keyboard and a screen reader go on from its heading.
 * It's the part that scrolls, not the heading: on a phone that one may be held at the top.
 */
export function bringTo(place: string) {
  const part = document.getElementById(place);
  part?.querySelector<HTMLElement>("h2, h3")?.focus({ preventScroll: true });
  part?.scrollIntoView({ behavior: prefersStillness() ? "auto" : "smooth" });
}
