const LOOK_EVERY_MS = 5_000;
const GIVE_UP_AFTER_MS = 20_000;
const OPENING_MAY_TAKE_MS = 60_000;
/** Long enough to see that the tap did something. */
const LOOK_FOR_AT_LEAST_MS = 800;

const status = document.querySelector("[role=status]");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** Ask our own server. A device can say it's online while nothing gets through. */
async function isInternetBack() {
  try {
    const signal = AbortSignal.timeout(GIVE_UP_AFTER_MS);
    return (await fetch("/", { cache: "no-store", signal })).ok;
  } catch {
    return false;
  }
}

/** This page is shown at the address of the page they wanted, so opening it again is enough. */
async function goBackIfPossible() {
  if (!(await isInternetBack())) return;
  location.reload();
  await wait(OPENING_MAY_TAKE_MS);
}

/** One at a time. On a slow line, asking again while the page opens would start it over. */
let looking;
function look() {
  looking ??= goBackIfPossible().finally(() => {
    looking = undefined;
  });
  return looking;
}

async function tryAgain() {
  status.textContent = "Looking…";
  document.body.classList.add("looking");
  await Promise.all([look(), wait(LOOK_FOR_AT_LEAST_MS)]);
  document.body.classList.remove("looking");
  status.textContent = "Still no internet. We'll keep looking.";
}

document.querySelector("button").addEventListener("click", tryAgain);
window.addEventListener("online", look);
setInterval(look, LOOK_EVERY_MS);
