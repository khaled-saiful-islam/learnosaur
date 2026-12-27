import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from "react";

/** The few pages we have don't need a routing library: this is the browser's own history. */
function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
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

/** Leave a page the way someone came. If they came from outside the app, open `path` instead. */
export function goBack(path: string) {
  const { inside } = (window.history.state ?? {}) as { inside?: boolean };
  if (inside) window.history.back();
  else go(path, "replaceState");
}

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);

/** The part of the address after the #, for a step within one page. */
export const currentStep = () => window.location.hash.slice(1);
export const useStep = () => useSyncExternalStore(subscribe, currentStep);

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string };

export function Link({ to, ...rest }: LinkProps) {
  function follow(event: MouseEvent) {
    // Leave "open in a new tab" and similar to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goTo(to);
  }
  return <a href={to} onClick={follow} {...rest} />;
}

export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    go(to, "replaceState");
  }, [to]);
  return null;
}
