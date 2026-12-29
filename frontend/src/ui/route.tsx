import { useEffect, useSyncExternalStore, type ComponentProps, type MouseEvent } from "react";
import { move, staysPut, type Side, type Way } from "./move";

const watchers = new Set<() => void>();
const tellAll = () => {
  for (const onChange of [...watchers]) onChange();
};

/** What we keep with each page in the browser's history */
type Kept = {
  /** The page before this one is ours too. */ inside?: boolean;
  /** How many pages deep it is, so we know which way Back and Forward go */ depth?: number;
  /** How far down they were when they went on from here */ y?: number;
  /** The path of the page before this one, so a button can say where Back leads */ from?: string;
  /** It's a tab, and they came from the one beside it. */ side?: Side;
};
const kept = () => (window.history.state ?? {}) as Kept;

/** Those who have to know at once that someone leaves. The page itself changes a moment later. */
const leavers = new Set<() => void>();

/** Where they were until now */
type Place = { depth: number; egg: string; side?: Side | undefined };
let last: Place = { depth: 0, egg: "" };
const here = (): Place => ({
  depth: kept().depth ?? 0,
  egg: window.location.hash.slice(1),
  side: kept().side,
});

/** The address has changed. Deeper pages rise, and sink on the way back. */
function moved(way: Way | null, change = tellAll) {
  const next = here();
  for (const tell of [...leavers]) tell();
  // The same game's egg is on both pages: on the way in the new address names it, and else the old.
  move(way, change, way === "in" ? next.egg : last.egg);
  last = next;
}

/** As long as a page takes to fill at most, how long it may still change after that, and how often we
 * look, in ms */
const FILLS_MS = 10_000;
const SETTLES_MS = 2_000;
const LOOK_MS = 50;
/** Around a message, so it doesn't touch the edge of the screen */
const SPACE = 16;

/**
 * As near to `y` as they can be with the page's message in sight, such as "That game isn't in your
 * nest any more." Without it they'd wonder where the egg is.
 */
function inSightFrom(y: number) {
  const news = document.querySelector("[data-news]:not(:empty)");
  if (!news) return y;
  const { top, bottom } = news.getBoundingClientRect();
  const lowest = window.scrollY + top - SPACE;
  const highest = window.scrollY + bottom + SPACE - window.innerHeight;
  return Math.max(0, Math.min(lowest, Math.max(y, highest)));
}

/**
 * Someone comes back, and wants to see the egg they came from. The browser would do this, but our
 * page grows and shrinks until its games have come from the server. So look again for a moment. If
 * we didn't note where they were, only a message moves the page.
 * Whoever moves the page themselves decides.
 */
function returnTo(y?: number) {
  const moving = new AbortController();
  const page = document.documentElement;
  const last = Date.now() + FILLS_MS;
  let until = Date.now() + SETTLES_MS;
  const look = () => {
    if (moving.signal.aborted) return;
    const place = inSightFrom(y ?? window.scrollY);
    const isHighEnough = page.scrollHeight - window.innerHeight >= place;
    if (!isHighEnough) until = Math.min(last, Date.now() + SETTLES_MS);
    else if (Math.abs(window.scrollY - place) > 1) window.scrollTo(0, place);
    if (Date.now() < until) setTimeout(look, LOOK_MS);
    else moving.abort();
  };
  const how = { signal: moving.signal, passive: true };
  for (const theirs of ["wheel", "touchstart", "pointerdown", "keydown", "popstate"])
    window.addEventListener(
      theirs,
      () => {
        moving.abort();
      },
      how,
    );
  look();
}

/** Which way Back or Forward went. One step from tab to tab goes to the side, as on the way there. */
function wayFrom(old: Place, next: Place): Way | null {
  const steps = next.depth - old.depth;
  if (steps === 1 && next.side) return next.side;
  if (steps === -1 && old.side) return old.side === "right" ? "left" : "right";
  return steps === 0 ? null : steps > 0 ? "in" : "out";
}

/** Back and Forward, on the browser's own buttons or with a finger */
const onBrowserMove = () => {
  const { y } = kept();
  const way = wayFrom(last, here());
  moved(way, () => {
    tellAll();
    // Between two tabs the picture stands still, so it doesn't go back to where they had it once.
    if (!staysPut(way)) returnTo(y);
  });
};

/**
 * The few pages we have don't need a routing library: this is the browser's own history. It tells
 * everyone at once. With a listener each, React draws after every one of them, so the old page
 * would still see the new address, take it for a wrong one, and send people somewhere else.
 */
export function onMove(onChange: () => void) {
  window.addEventListener("popstate", onBrowserMove); // Only once, however often it's asked for
  watchers.add(onChange);
  return () => {
    watchers.delete(onChange);
  };
}

/**
 * Like `onMove`, but before the page begins to move. For anything that must stop when someone walks
 * away: in that moment a late reply could still open the parent area for a child (ACC-10).
 */
export function onLeaving(then: () => void) {
  window.addEventListener("popstate", onBrowserMove);
  leavers.add(then);
  return () => {
    leavers.delete(then);
  };
}

/**
 * Open another page of the app. `keepPlace` is false if the page they leave brings them back to one
 * line of it by itself. Only one of us may decide where they are.
 */
export function goTo(path: string, { keepPlace = true } = {}) {
  open(path, keepPlace ? window.scrollY : undefined);
  moved("in", () => {
    tellAll();
    window.scrollTo(0, 0);
  });
}

/** The next page in the browser's history. `y` is where they were on this one. */
function open(path: string, y?: number, side?: Side) {
  const depth = (kept().depth ?? 0) + 1;
  const from = window.location.pathname;
  window.history.replaceState({ ...kept(), y } satisfies Kept, "");
  window.history.pushState({ inside: true, depth, from, side } satisfies Kept, "", path);
}

const goAside = (side: Side) => (path: string) => {
  open(path, window.scrollY, side);
  moved(side);
};
/** Open the tab on the left of this one, or on the right. All the rest of the page stands still. */
export const goLeft = goAside("left");
export const goRight = goAside("right");

/** Another page in the place of this one. */
function goInstead(path: string, way: Way | null) {
  window.history.replaceState({ inside: false, depth: kept().depth ?? 0 } satisfies Kept, "", path);
  moved(way);
}

/** Another view of the page someone is on, such as another year. Back still leaves the page. */
export function goAcross(path: string) {
  window.history.replaceState(window.history.state, "", path);
  moved(null);
}

/** Leave a page the way someone came. If they came from outside the app, open `path` instead. */
export function goBack(path: string) {
  if (kept().inside) window.history.back();
  else goInstead(path, "out");
}

/** Where Back leads, if that's one of our own pages */
export const cameFrom = () => (kept().inside ? kept().from : undefined);

export const usePath = () => useSyncExternalStore(onMove, () => window.location.pathname);

/** The part of the address after the #, for a step within one page. */
export const currentStep = () => window.location.hash.slice(1);
export const useStep = () => useSyncExternalStore(onMove, currentStep);

type LinkProps = ComponentProps<"a"> & { to: string; go?: (path: string) => void };

export function Link({ to, go = goTo, ...rest }: LinkProps) {
  function follow(event: MouseEvent) {
    // Leave "open in a new tab" and similar to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(to);
  }
  return <a href={to} onClick={follow} {...rest} />;
}

export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    goInstead(to, null);
  }, [to]);
  return null;
}
