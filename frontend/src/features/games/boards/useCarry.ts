import { wait } from "../wait";
import { animate, useMotionValue, type ValueAnimationTransition } from "motion/react";
import { useMemo, useRef } from "react";
import type { Point } from "./useDrag";

const FLY: ValueAnimationTransition<number> = { type: "spring", stiffness: 210, damping: 24 };

/** Moves the one thing that's being carried. The values go straight to it, without React. */
export function useCarry(calm: boolean) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const busy = useRef(false);

  return useMemo(
    () => ({
      x,
      y,
      /** One move at a time. False if the last one isn't over. */
      begin: () => {
        if (busy.current) return false;
        busy.current = true;
        return true;
      },
      end: () => {
        busy.current = false;
      },
      isBusy: () => busy.current,
      /** How far it is from where it lies */
      put: (to: Point) => {
        x.jump(to.x);
        y.jump(to.y);
      },
      fly: async (to: Point, ms = 340) => {
        if (calm) {
          x.jump(to.x);
          y.jump(to.y);
          return;
        }
        animate(x, to.x, FLY);
        animate(y, to.y, FLY);
        await wait(ms);
      },
      /** Time to look at something. None of it when calm. */
      moment: (ms: number) => (calm ? Promise.resolve() : wait(ms)),
    }),
    [calm, x, y],
  );
}
