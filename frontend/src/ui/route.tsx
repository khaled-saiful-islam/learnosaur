import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from "react";

const watchers = new Set<() => void>();
const tellAll = () => {
  for (const onChange of [...watchers]) onChange();
};

/**
 * The few pages we have don't need a routing library: this is the browser's own history. It tells
 * everyone at once. With a listener each, React draws after every one of them, so the old page
 * would still see the new address, take it for a wrong one, and send people somewhere else.
 */
export function onMove(onChange: () => void) {
  window.addEventListener("popstate", tellAll); // Only once, however often it's asked for
  watchers.add(onChange);
  return () => {
    watchers.delete(onChange);
  };
}

function go(to: string, how: "pushState" | "replaceState") {
  // Remember that the page before this one is ours too.
  window.history[how]({ inside: how === "pushState" }, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Open another page of the app. */
export function goTo(path: string) {
  go(path, "pushState");
  window.scrollTo(0, 0);
}

/** Another view of the page someone is on, such as another year. Back still leaves the page. */
export function goAcross(path: string) {
  window.history.replaceState(window.history.state, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Leave a page the way someone came. If they came from outside the app, open `path` instead. */
export function goBack(path: string) {
  const { inside } = (window.history.state ?? {}) as { inside?: boolean };
  if (inside) window.history.back();
  else go(path, "replaceState");
}

export const usePath = () => useSyncExternalStore(onMove, () => window.location.pathname);

/** The part of the address after the #, for a step within one page. */
export const currentStep = () => window.location.hash.slice(1);
export const useStep = () => useSyncExternalStore(onMove, currentStep);

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; go?: typeof goTo };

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
    go(to, "replaceState");
  }, [to]);
  return null;
}
