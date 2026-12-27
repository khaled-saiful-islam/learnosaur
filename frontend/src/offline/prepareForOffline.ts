/**
 * Get what's needed to say that there's no internet, while there still is: the offline page, and
 * the bold font that messages use. The app works without them, so a refusal doesn't matter.
 */
export async function prepareForOffline() {
  // Browsers only offer this on https and on localhost. What it does: public/sw.js
  const worker = "serviceWorker" in navigator && navigator.serviceWorker.register("/sw.js");
  await Promise.allSettled([worker, document.fonts.load("700 1em Andika")]);
}
