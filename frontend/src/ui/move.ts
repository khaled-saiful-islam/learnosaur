import { flushSync } from "react-dom";
import { prefersStillness } from "./stillness";

/** Further in, such as from the nests to a game, or back out again */
export type Way = "in" | "out";

/** Long enough for our server to send what a page needs, so people don't see it empty first. */
const MOST_WAIT_MS = 350;

/** A page is there when it has its heading. Until then the old one stays, for a moment at most. */
const pageIsThere = () =>
  new Promise<void>((resolve) => {
    const isThere = () => document.querySelector("h1") !== null;
    if (isThere()) {
      resolve();
      return;
    }
    const watcher = new MutationObserver(() => {
      if (isThere()) finish();
    });
    const timer = setTimeout(finish, MOST_WAIT_MS);
    function finish() {
      clearTimeout(timer);
      watcher.disconnect();
      resolve();
    }
    watcher.observe(document.body, { childList: true, subtree: true });
  });

/** An egg that's on both pages flies from one to the other. Drawings of a game carry `data-egg`. */
function carry(egg: string | undefined) {
  if (!egg) return () => undefined;
  const drawings = [...document.querySelectorAll<HTMLElement>(`[data-egg="${CSS.escape(egg)}"]`)];
  const seen = drawings.find((each) => {
    const { top, bottom } = each.getBoundingClientRect();
    return bottom >= 0 && top <= window.innerHeight;
  });
  seen?.style.setProperty("view-transition-name", "egg");
  return () => {
    seen?.style.removeProperty("view-transition-name");
  };
}

let isChanging = false;

/**
 * Change the page with a movement that says where someone goes: the next page rises like a hill,
 * and sinks again on the way back (`index.css`). Without it for someone who asked for less movement,
 * and in a browser that can't. The page changes just the same.
 */
export function move(way: Way | null, change: () => void, egg?: string) {
  // One page may send people straight on to another. That's one movement.
  if (isChanging || way === null || !("startViewTransition" in document) || prefersStillness()) {
    change();
    return;
  }
  isChanging = true;
  const page = document.documentElement;
  page.dataset.way = way;
  const putDown = carry(egg);
  let putDownAgain: () => void = () => undefined;
  const moving = document.startViewTransition(async () => {
    try {
      putDown();
      flushSync(change);
      await pageIsThere();
      putDownAgain = carry(egg);
    } finally {
      isChanging = false;
    }
  });
  const end = () => {
    putDownAgain();
    // Another one may have begun meanwhile.
    if (!isChanging) delete page.dataset.way;
  };
  // Skipped, because another one began or the tab was hidden: the page has changed anyway.
  moving.ready.catch(() => undefined);
  moving.finished.then(end, end);
}

/** The same hill as in `index.css`, measured by the screen, because a page can be much longer. */
const HILL = [
  { clipPath: "ellipse(90vw 0vh at 50% 100vh)" },
  { clipPath: "ellipse(150vw 160vh at 50% 100vh)" },
];

/**
 * Let a page that's there already rise. For when somebody else takes over the device, such as after
 * a password or a PIN: that change never waits for a movement, or someone could walk away meanwhile.
 */
export function rise(page: HTMLElement) {
  if (!("animate" in page) || prefersStillness()) return;
  page.animate(HILL, { duration: 520, easing: "cubic-bezier(0.3, 0.6, 0.2, 1)" });
}
