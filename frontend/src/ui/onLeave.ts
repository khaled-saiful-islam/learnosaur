import { onMove } from "./route";

const LONG = 60_000;

/**
 * Call `then` when someone leaves this page: for another page or site, or for another tab or app
 * for more than a minute. Whoever comes back may be a child.
 */
export function onLeave(then: () => void) {
  const from = window.location.pathname;
  let awaySince = Infinity;
  const moved = () => {
    if (window.location.pathname !== from) then();
  };
  const looked = () => {
    if (document.hidden) awaySince = Date.now();
    else if (Date.now() - awaySince > LONG) then();
  };
  const stopMoves = onMove(moved);
  window.addEventListener("pagehide", then);
  document.addEventListener("visibilitychange", looked);
  return () => {
    stopMoves();
    window.removeEventListener("pagehide", then);
    document.removeEventListener("visibilitychange", looked);
  };
}
