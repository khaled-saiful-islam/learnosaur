const SLOW_AFTER_MS = 5_000;

const loadAgain = () => {
  window.location.reload();
};

/**
 * Browsers can keep a page alive after someone opens another site, and Back brings it back exactly
 * as it was: with a typed password, or a family's names. Whoever pressed Back may be a child. So
 * hide the app as they leave, and if the page ever comes back, load it again from the start.
 */
export function startAgainAfterBack(app: HTMLElement, load = loadAgain) {
  window.addEventListener("pagehide", () => {
    app.hidden = true;
  });
  window.addEventListener("pageshow", () => {
    if (!app.hidden) return;
    load();
    // On a slow line, or if they stop it, show the message in index.html. It has a button.
    setTimeout(() => {
      document.documentElement.dataset.app = "slow";
    }, SLOW_AFTER_MS);
  });
}
