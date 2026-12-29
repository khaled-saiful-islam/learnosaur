export type Point = { x: number; y: number };

/** A mouse has to move this far, or it's a click. */
const MOUSE_PX = 6;
/** A finger has to rest this long, or it's a tap, a swipe or a scroll. */
const HOLD_MS = 300;
/** It's never quite still. Further than this it's on its way somewhere. */
const RESTING_PX = 10;

type Hears = {
  /** It's picked up now. */ onLift: (at: Point) => void;
  onMove: (at: Point) => void;
  onDrop: (at: Point) => void;
  /** Escape, or the browser needed the finger. */ onCancel: () => void;
};

/**
 * Follow one finger or mouse from where it came down, wherever it goes. It listens to the window,
 * because the egg it started on may be gone before it ends. Returns what stops it.
 */
export function followPointer(down: PointerEvent, { onLift, onMove, onDrop, onCancel }: Hears) {
  const isFinger = down.pointerType === "touch" || down.pointerType === "pen";
  const start = { x: down.clientX, y: down.clientY };
  let at = start;
  let isLifted = false;
  const listening = new AbortController();
  const { signal } = listening;

  const lift = () => {
    isLifted = true;
    onLift(at);
  };
  const resting = isFinger ? window.setTimeout(lift, HOLD_MS) : undefined;
  const stop = () => {
    window.clearTimeout(resting);
    listening.abort();
  };
  const cancel = () => {
    stop();
    if (!isLifted) return;
    ignoreNextClick();
    onCancel();
  };
  const isOurs = (event: PointerEvent) => event.pointerId === down.pointerId;

  const move = (event: PointerEvent) => {
    if (!isOurs(event)) return;
    if (!isFinger && event.buttons === 0) {
      // It came up where the page couldn't see it, such as over a menu of the browser.
      cancel();
      return;
    }
    at = { x: event.clientX, y: event.clientY };
    if (isLifted) {
      onMove(at);
      return;
    }
    const far = Math.hypot(at.x - start.x, at.y - start.y);
    if (isFinger && far > RESTING_PX) stop();
    if (!isFinger && far >= MOUSE_PX) lift();
  };
  const up = (event: PointerEvent) => {
    if (!isOurs(event)) return;
    stop();
    if (!isLifted) return;
    ignoreNextClick();
    onDrop({ x: event.clientX, y: event.clientY });
  };

  window.addEventListener("pointermove", move, { signal });
  window.addEventListener("pointerup", up, { signal });
  const lost = (event: PointerEvent) => {
    if (isOurs(event)) cancel();
  };
  // The page moves under a mouse that stays where it is.
  const scrolled = () => {
    if (isLifted) onMove(at);
  };
  // Android opens a menu for a link that's held.
  const menu = (event: Event) => {
    if (isFinger) event.preventDefault();
  };
  window.addEventListener("pointercancel", lost, { signal });
  window.addEventListener("blur", cancel, { signal });
  window.addEventListener("scroll", scrolled, { signal, passive: true });
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !isLifted) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    },
    { signal, capture: true },
  );
  window.addEventListener("contextmenu", menu, { signal });
  return stop;
}

/**
 * The browser may send a click when the pointer comes up, and that isn't a tap. The next real tap
 * starts with a pointer that goes down. A click from a key or a screen reader says 0.
 */
function ignoreNextClick() {
  const listening = new AbortController();
  const how = { signal: listening.signal, capture: true };
  const ignore = (event: MouseEvent) => {
    if (event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    listening.abort();
  };
  const isOver = () => {
    listening.abort();
  };
  window.addEventListener("click", ignore, how);
  window.addEventListener("pointerdown", isOver, how);
}
