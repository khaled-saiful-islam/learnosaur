const DOUBLE_TAP_MS = 500;
const SAME_PLACE_PX = 30;
const CONTROLS = "button, a, input";

type Tap = { at: number; x: number; y: number; control: Element; places: Map<Element, DOMRect> };

/** What a tap presses. Tapping a label is the same as tapping its box. */
function controlOf({ target }: Event): Element | null {
  if (!(target instanceof Element)) return null;
  return target.closest("label")?.control ?? target.closest(CONTROLS);
}
const placesNow = (page: Document) =>
  new Map(Array.from(page.querySelectorAll(CONTROLS), (it) => [it, it.getBoundingClientRect()]));

const isAt = (place: DOMRect | undefined, x: number, y: number) =>
  place && x >= place.left && x <= place.right && y >= place.top && y <= place.bottom;

/**
 * Some people double-tap everything. If the first tap changes the page, something else may now be
 * under the finger, such as "Delete Aina". Hold the second tap back, unless it presses what was
 * already there at the first one.
 */
export function ignoreSecondTaps(page: Document) {
  let first: Tap | null = null;

  function onClick(event: MouseEvent) {
    const control = controlOf(event);
    const { clientX: x, clientY: y } = event;
    // When the finger came down. On a slow phone the page may only get to it much later.
    const at = event.timeStamp;
    // 0 means a key or a screen reader pressed it, not a finger.
    if (!control || event.detail === 0) return;
    const again =
      first &&
      at - first.at < DOUBLE_TAP_MS &&
      Math.hypot(x - first.x, y - first.y) < SAME_PLACE_PX;
    if (first && again && control !== first.control && !isAt(first.places.get(control), x, y)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      first = { ...first, at };
      return;
    }
    first = { at, x, y, control, places: placesNow(page) };
  }
  /** Someone who has typed since then isn't double-tapping. */
  function onInput() {
    first = null;
  }

  page.addEventListener("click", onClick, { capture: true });
  page.addEventListener("input", onInput, { capture: true });
  return () => {
    page.removeEventListener("click", onClick, { capture: true });
    page.removeEventListener("input", onInput, { capture: true });
  };
}
