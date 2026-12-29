import { animate, useMotionValue, useSpring, useTransform, useVelocity } from "motion/react";
import { useMemo } from "react";
import { prefersStillness } from "../../../ui/stillness";
import { wait } from "../wait";
import type { Point } from "./followPointer";

/** In the air an egg is a little larger, and leans a little. */
const IN_THE_AIR = 1.14;
const LEAN = 7;
/** How far it swings behind a fast hand, in degrees */
const SWING = 16;
const FAST = 1600;
/** An egg is this much higher than it's wide. */
export const HIGH = 1.3;
/** A finger would hide the egg, so then it's above it. In parts of its height */
const ABOVE_A_FINGER = 0.62;

const LIFT = { type: "spring", stiffness: 420, damping: 30 } as const;
const HOP_MS = 430;
const BACK_MS = 280;

type Box = Pick<DOMRect, "left" | "top" | "width" | "height">;
const middleOf = ({ left, top, width, height }: Box): Point => ({
  x: left + width / 2,
  y: top + height / 2,
});

/** Moves the one egg that's in the air. The values go straight to it, without React. */
export function useFlight() {
  // Where the hand is, and how far the egg's middle is from it
  const handX = useMotionValue(0);
  const handY = useMotionValue(0);
  const besideX = useMotionValue(0);
  const besideY = useMotionValue(0);
  const scale = useMotionValue(1);
  const lean = useMotionValue(0);
  const x = useTransform(() => handX.get() + besideX.get());
  const y = useTransform(() => handY.get() + besideY.get());
  const pull = useTransform(useVelocity(handX), [-FAST, 0, FAST], [-SWING, 0, SWING]);
  const swing = useSpring(pull, { stiffness: 260, damping: 18 });
  const rotate = useTransform(() => lean.get() + (prefersStillness() ? 0 : swing.get()));

  const moves = useMemo(() => {
    const put = (at: Point) => {
      handX.jump(at.x);
      handY.jump(at.y);
    };
    return {
      /** From its place on the shelf into the hand */
      lift: (egg: Box, hand: Point, isFinger: boolean) => {
        const from = middleOf(egg);
        const above = isFinger ? -ABOVE_A_FINGER * egg.width * HIGH : 0;
        put(hand);
        if (prefersStillness()) {
          besideX.jump(0);
          besideY.jump(above);
          scale.jump(IN_THE_AIR);
          return;
        }
        besideX.jump(from.x - hand.x);
        besideY.jump(from.y - hand.y);
        scale.jump(1);
        animate(besideX, 0, LIFT);
        animate(besideY, above, LIFT);
        animate(scale, IN_THE_AIR, LIFT);
        animate(lean, LEAN, LIFT);
      },
      follow: (hand: Point) => {
        handX.set(hand.x);
        handY.set(hand.y);
      },
      middle: (): Point => ({ x: x.get(), y: y.get() }),
      /** Into a nest it hops. Back to its place it's simply taken. */
      fly: async (to: Box, width: number, isHop: boolean) => {
        if (prefersStillness()) return;
        const from = { x: x.get(), y: y.get() };
        const goal = middleOf(to);
        for (const value of [besideX, besideY, scale, lean]) value.stop();
        besideX.jump(0);
        besideY.jump(0);
        put(from);
        const ms = isHop ? HOP_MS : BACK_MS;
        const duration = ms / 1000;
        const top = Math.min(from.y, goal.y) - 0.6 * to.height;
        animate(handX, goal.x, { duration, ease: isHop ? "linear" : "easeInOut" });
        if (isHop) animate(handY, [from.y, top, goal.y], { duration, ease: ["easeOut", "easeIn"] });
        else animate(handY, goal.y, { duration, ease: "easeInOut" });
        animate(scale, to.width / width, { duration });
        animate(lean, 0, { duration });
        await wait(ms);
      },
    };
  }, [handX, handY, besideX, besideY, scale, lean, x, y]);
  return { style: { x, y, scale, rotate }, moves };
}
export type Flight = ReturnType<typeof useFlight>;
