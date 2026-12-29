import { newId } from "./newId";

/**
 * What a parent is still writing, so a reload loses nothing: the words for a new game, or a changed
 * question. Only this tab keeps it, in `sessionStorage`. It can hold a child's name and what they
 * find hard, so all of it goes when someone signs out, in this tab or another (D-31). Whatever puts
 * a note back later, such as a reply that was on its way, must first ask if it was forgotten.
 */
const MARK = "learnosaur-signed-out";

const forgetters = new Set<() => void>();
/** For notes that are also in memory. Returns how to stop listening. */
export function onNotesForgotten(then: () => void) {
  forgetters.add(then);
  return () => {
    forgetters.delete(then);
  };
}

function clearTab(mark: string) {
  sessionStorage.clear();
  sessionStorage.setItem(MARK, mark);
  for (const tell of forgetters) tell();
}

/** Someone has signed out. The mark tells every other tab, also one that's opened again later. */
export function forgetNotes() {
  const mark = newId();
  ifAllowed(() => {
    localStorage.setItem(MARK, mark);
  });
  ifAllowed(() => {
    clearTab(mark);
  });
}

/** No family belongs to this browser any more. Their account may be gone from another device. */
export function forgetNotesHere() {
  ifAllowed(() => {
    clearTab(localStorage.getItem(MARK) ?? "");
  });
}

/** Someone may have signed out in another tab since this one wrote something. */
export function dropOldNotes() {
  ifAllowed(() => {
    const mark = localStorage.getItem(MARK);
    if (mark && mark !== sessionStorage.getItem(MARK)) clearTab(mark);
  });
}

/** Call it once, before anything is read. The browser says so when another tab signs out. */
export function keepNotesFresh() {
  dropOldNotes();
  window.addEventListener("storage", dropOldNotes);
}

/** A browser may refuse to keep anything. Then there's nothing to forget either. */
function ifAllowed(action: () => void) {
  try {
    action();
  } catch {
    // Nothing is kept.
  }
}
