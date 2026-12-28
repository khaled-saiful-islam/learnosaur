/** One for the whole page: a channel never hears what it says itself. */
const channel = new BroadcastChannel("learnosaur-changed-hands");

/** The parent has signed out or handed over the device. Their other open tabs must close too. */
export function tellOtherTabs() {
  channel.postMessage(null);
}

/** Call `then` when another tab says so. Returns how to stop listening. */
export function onChangedHands(then: () => void) {
  channel.addEventListener("message", then);
  return () => {
    channel.removeEventListener("message", then);
  };
}
