import { useEffect, useSyncExternalStore, type ComponentProps, type MouseEvent } from "react";
import { move, type Way } from "./move";

const watchers = new Set<() => void>();
const tellAll = () => {
  for (const onChange of [...watchers]) onChange();
};

/** What we keep with each page in the browser's history */
type Kept = {
  /** The page before this one is ours too. */ inside?: boolean;
  /** How many pages deep it is, so we know which way Back and Forward go */ depth?: number;
};
const kept = () => (window.history.state ?? {}) as Kept;

/** Those who have to know at once that someone leaves. The page itself changes a moment later. */
const leavers = new Set<() => void>();

/** Where they were until now */
let last = { depth: 0, egg: "" };
const here = () => ({ depth: kept().depth ?? 0, egg: window.location.hash.slice(1) });

/** The address has changed. Deeper pages rise, and sink on the way back. */
function moved(way: Way | null, change = tellAll) {
  const next = here();
  for (const tell of [...leavers]) tell();
  // The same game's egg is on both pages: on the way in the new address names it, and else the old.
  move(way, change, way === "in" ? next.egg : last.egg);
  last = next;
}

/** Back and Forward, on the browser's own buttons or with a finger */
const onBrowserMove = () => {
  const { depth } = here();
  moved(depth === last.depth ? null : depth > last.depth ? "in" : "out");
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

/** Open another page of the app. */
export function goTo(path: string) {
  const depth = (kept().depth ?? 0) + 1;
  window.history.pushState({ inside: true, depth } satisfies Kept, "", path);
  moved("in", () => {
    tellAll();
    window.scrollTo(0, 0);
  });
}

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

export const usePath = () => useSyncExternalStore(onMove, () => window.location.pathname);

/** The part of the address after the #, for a step within one page. */
export const currentStep = () => window.location.hash.slice(1);
export const useStep = () => useSyncExternalStore(onMove, currentStep);

type LinkProps = ComponentProps<"a"> & { to: string; go?: typeof goTo };

export function Link({ to, go: open = goTo, ...rest }: LinkProps) {
  function follow(event: MouseEvent) {
    // Leave "open in a new tab" and similar to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(to);
  }
  return <a href={to} onClick={follow} {...rest} />;
}

export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    goInstead(to, null);
  }, [to]);
  return null;
}
