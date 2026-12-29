import { flushSync } from "react-dom";
import { prefersStillness } from "./stillness";

/** To the tab beside this one, on a page where only the words under the tabs are different */
export type Side = "left" | "right";
/** Further in, such as from the nests to a game, or back out again. Or to the side. */
export type Way = "in" | "out" | Side;

const isAside = (way: Way) => way === "left" || way === "right";
/** What the front door has on each of its tabs (`FrontDoor.tsx`). */
const onTheDoor = (part: string) => document.querySelector<HTMLElement>(`[data-door="${part}"]`);

/** To the side only where both pages have the tabs. A child who's in finds their valley there. */
const onlyWithTabs = (way: Way): Way => {
  if (!isAside(way) || onTheDoor("tabs")) return way;
  return way === "right" ? "in" : "out";
};

/** From one tab to the other, where all that's on both stays in its place */
export const staysPut = (way: Way | null) => way !== null && isAside(onlyWithTabs(way));

/** The old words fade. All the rest is on both tabs, so it just stays (`index.css`). */
function letFade() {
  for (const part of ["words", "job"])
    onTheDoor(part)?.style.setProperty("view-transition-name", `door-${part}`);
}

/** Where the nest, the hills and the tabs stand follows from how tall these are. */
const ROOMS = ["sky", "paper"];
const howTall = () => ROOMS.map((part) => onTheDoor(part)?.getBoundingClientRect().height ?? 0);

/**
 * A tab with more on it needs a taller paper, and with it everything stands somewhere else. So the
 * paper grows or shrinks to its new size, and all the rest glides along. It would jump otherwise.
 * `y` is how far down they were. A shorter page can't be scrolled as far, so the browser has moved
 * it already. From the old place it does that bit by bit, while the paper shrinks.
 */
function glideFrom(before: number[], y: number) {
  howTall().forEach((now, i) => {
    const old = before[i] ?? now;
    const room = onTheDoor(ROOMS[i] ?? "");
    if (!room || !("animate" in room) || Math.abs(now - old) < 0.5) return;
    room.animate([{ height: `${String(old)}px` }, { height: `${String(now)}px` }], {
      duration: 320,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
    });
  });
  if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
}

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
 * and sinks again on the way back (`index.css`). From one tab to the other the page stands still,
 * and only the words change. Without all this for someone who asked for less movement, and in a
 * browser that can't. The page changes just the same.
 */
export function move(way: Way | null, change: () => void, egg?: string) {
  // One page may send people straight on to another. That's one movement.
  if (isChanging || way === null || !("startViewTransition" in document) || prefersStillness()) {
    change();
    return;
  }
  isChanging = true;
  const page = document.documentElement;
  page.dataset.way = onlyWithTabs(way);
  delete page.dataset.there;
  const [tall, y] = [howTall(), window.scrollY];
  if (staysPut(way)) letFade();
  const putDown = carry(egg);
  let putDownAgain: () => void = () => undefined;
  const moving = document.startViewTransition(async () => {
    try {
      putDown();
      flushSync(change);
      await pageIsThere();
      page.dataset.way = onlyWithTabs(way);
      page.dataset.there = "";
      if (staysPut(way)) glideFrom(tall, y);
      putDownAgain = carry(egg);
    } finally {
      isChanging = false;
    }
  });
  const end = () => {
    putDownAgain();
    // Another one may have begun meanwhile.
    if (isChanging) return;
    delete page.dataset.way;
    delete page.dataset.there;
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
