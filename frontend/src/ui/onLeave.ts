import { onLeaving } from "./route";

const LONG = 60_000;

/** With what comes after the #, because that can be another child or another game. */
const here = () => window.location.pathname + window.location.hash;

/**
 * Call `then` when someone leaves this page: for another page or site, or for another tab or app
 * for more than a minute. Whoever comes back may be a child.
 */
export function onLeave(then: () => void) {
  const from = here();
  let awaySince = Infinity;
  const moved = () => {
    if (here() !== from) then();
  };
  const looked = () => {
    if (document.hidden) awaySince = Date.now();
    else if (Date.now() - awaySince > LONG) then();
  };
  const stopMoves = onLeaving(moved);
  window.addEventListener("pagehide", then);
  document.addEventListener("visibilitychange", looked);
  return () => {
    stopMoves();
    window.removeEventListener("pagehide", then);
    document.removeEventListener("visibilitychange", looked);
  };
}
