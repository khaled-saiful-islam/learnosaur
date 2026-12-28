import { useRef, type PointerEvent } from "react";

export type Point = { x: number; y: number };
/** A finger is never quite still. Up to here nothing moves. */
const STILL_PX = 8;
/**
 * A small child's tap can slide this far. The thing follows the finger, but if it's let go so near
 * to where it was, it goes back. Every nest, plate or shell is further away than this.
 */
export const NEAR_PX = 40;

type Drag = {
  /** False if it can't be moved just now. */
  onLift: () => boolean;
  /**
   * Where the finger is, from the stage's corner, and how far it has moved. While that isn't far,
   * letting go puts it back.
   */
  onDrag: (finger: Point, by: Point, isFar: boolean) => void;
  /** Nothing if it goes back: it's still near, or the browser took the finger away to scroll. */
  onLetGo: (finger: Point | null) => void;
};

/** For something that can be dragged, and tapped as well. Only a finger or mouse drags. */
export function useDrag({ onLift, onDrag, onLetGo }: Drag) {
  /** `furthest` is how far the finger has been from where it came down. */
  const drag = useRef<{ from: Point; furthest: number } | null>(null);
  const dragged = useRef(false);

  const pointOf = ({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>): Point => {
    const stage = currentTarget.closest("[data-stage]")?.getBoundingClientRect();
    return { x: clientX - (stage?.left ?? 0), y: clientY - (stage?.top ?? 0) };
  };
  const down = (event: PointerEvent<HTMLElement>) => {
    dragged.current = false;
    if (event.button !== 0 || !onLift()) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { from: pointOf(event), furthest: 0 };
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current;
    if (!now) return;
    const at = pointOf(event);
    const by = { x: at.x - now.from.x, y: at.y - now.from.y };
    const far = Math.hypot(by.x, by.y);
    const furthest = Math.max(now.furthest, far);
    drag.current = { ...now, furthest };
    if (furthest > STILL_PX) onDrag(at, by, far > NEAR_PX);
  };
  const up = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current;
    drag.current = null;
    if (!now || now.furthest <= STILL_PX) return;
    const at = pointOf(event);
    const isOver = event.type === "pointerup";
    const isFar = Math.hypot(at.x - now.from.x, at.y - now.from.y) > NEAR_PX;
    // It only shook. A phone doesn't send a click after so much movement, so send one ourselves.
    if (isOver && now.furthest <= NEAR_PX) sendClick(event);
    dragged.current = true;
    onLetGo(isOver && isFar ? at : null);
  };

  return {
    handlers: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: up,
    },
    /**
     * After a drag the browser may send a click too, and that one isn't a tap. A click with
     * `detail` 0 comes from a key or a screen reader, so it always is.
     */
    wasDragged: ({ detail }: { detail: number }) => dragged.current && detail !== 0,
  };
}

/** Like the browser's own, so whatever looks at taps sees this one too. */
function sendClick({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>) {
  const click = { bubbles: true, cancelable: true, detail: 1, clientX, clientY };
  currentTarget.dispatchEvent(new MouseEvent("click", click));
}
