/** The goal someone made a game for, and whether it stood in Practise next */
export type ComingBack = { code: string; isNext: boolean };

/** Where the button of a goal is. No goal is on the page twice. */
export const idOf = (code: string) => `goal-${code}`;

/**
 * They go on from the button they pressed, with all of its line in sight: from the top of the page
 * if the line is on the first screen, and else in the middle of the screen, where nothing that's
 * held covers it.
 */
export function comeBackTo({ code }: ComingBack) {
  const button = document.getElementById(idOf(code));
  if (!button) return;
  const line = button.closest("li") ?? button;
  button.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (line.getBoundingClientRect().bottom > window.innerHeight)
    line.scrollIntoView({ block: "center" });
}
