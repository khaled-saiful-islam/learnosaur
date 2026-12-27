import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from "react";

/** The few pages we have don't need a routing library: this is the browser's own history. */
function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
  };
}

function go(to: string, how: "pushState" | "replaceState") {
  window.history[how](null, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string };

export function Link({ to, ...rest }: LinkProps) {
  function follow(event: MouseEvent) {
    // Leave "open in a new tab" and similar to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(to, "pushState");
    window.scrollTo(0, 0);
  }
  return <a href={to} onClick={follow} {...rest} />;
}

export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    go(to, "replaceState");
  }, [to]);
  return null;
}
