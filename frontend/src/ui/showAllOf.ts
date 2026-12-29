import { prefersStillness } from "./stillness";

/**
 * Scroll to this part, unless all of it is in sight already. What's behind the bar that some pages
 * have at the bottom isn't.
 */
export function showAllOf(part: HTMLElement | null) {
  if (!part) return;
  const bar = document.querySelector("[data-held]");
  const end = Math.min(bar?.getBoundingClientRect().top ?? Infinity, window.innerHeight);
  const { top, bottom } = part.getBoundingClientRect();
  if (top >= 0 && bottom <= end) return;
  part.scrollIntoView({ behavior: prefersStillness() ? "auto" : "smooth" });
}
