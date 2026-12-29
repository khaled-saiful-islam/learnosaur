import { animate, useMotionValue } from "motion/react";
import { useRef, type MouseEvent, type PointerEvent } from "react";
import { prefersStillness } from "../../../ui/stillness";
import type { Way } from "./usePages";

/** Before this, a finger is only resting. */
const STILL_PX = 10;
/** This far across turns the page. */
const FAR_PX = 56;
/** Past the end the shelf hardly gives way. */
const STIFF = 0.2;

type Swipe = { x: number; y: number; isSwipe: boolean };

/**
 * A finger moves the eggs sideways, and turns the page if it goes far enough. Up and down belongs to
 * the browser (`touch-action`), and it takes the finger away to scroll.
 */
export function useSwipe(turn: (way: Way) => void, isEnd: Record<Way, boolean>) {
  const x = useMotionValue(0);
  const swipe = useRef<Swipe | null>(null);
  const wasSwiped = useRef(false);

  const wayOf = (by: number): Way => (by < 0 ? "older" : "newer");
  const down = ({ pointerType, isPrimary, clientX, clientY }: PointerEvent) => {
    wasSwiped.current = false;
    if (pointerType === "mouse" || !isPrimary) return;
    swipe.current = { x: clientX, y: clientY, isSwipe: false };
  };
  const move = ({ clientX, clientY }: PointerEvent) => {
    const now = swipe.current;
    // An egg that was picked up goes with the finger now, not the shelf.
    if (!now || document.documentElement.dataset.dragging !== undefined) {
      swipe.current = null;
      return;
    }
    const [across, along] = [clientX - now.x, clientY - now.y];
    if (!now.isSwipe) {
      if (Math.hypot(across, along) < STILL_PX) return;
      if (Math.abs(across) < Math.abs(along)) swipe.current = null;
      else swipe.current = { ...now, isSwipe: true };
      return;
    }
    x.set(isEnd[wayOf(across)] ? across * STIFF : across);
  };
  const up = ({ type, clientX }: PointerEvent) => {
    const now = swipe.current;
    swipe.current = null;
    if (!now?.isSwipe) return;
    wasSwiped.current = true;
    const across = clientX - now.x;
    if (type === "pointerup" && Math.abs(across) >= FAR_PX && !isEnd[wayOf(across)]) {
      x.jump(0);
      turn(wayOf(across));
    } else if (prefersStillness()) x.jump(0);
    else animate(x, 0, { type: "spring", stiffness: 400, damping: 34 });
  };

  return {
    x,
    handlers: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: up,
      // Some browsers take the end of a swipe for a tap. A key or a screen reader says 0.
      onClickCapture: (click: MouseEvent) => {
        if (!wasSwiped.current || click.detail === 0) return;
        click.preventDefault();
        click.stopPropagation();
      },
    },
  };
}
