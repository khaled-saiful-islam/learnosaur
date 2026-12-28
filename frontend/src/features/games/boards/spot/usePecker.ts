import { wait } from "../../wait";
import { animate, useMotionValue, useTransform, type ValueAnimationTransition } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import { PECKER_FEET } from "../../../../ui/art/Pecker";

type How = ValueAnimationTransition<number>;
const FLY: How = { duration: 0.3, ease: [0.3, 0, 0.2, 1] };
const HOME: How = { type: "spring", stiffness: 90, damping: 14 };
const FLY_MS = 300;
const PECK_MS = 90;
const HOME_MS = 420;
/** Where on a stone it pecks, from the left */
const AT = 0.84;

/** It fits between the paper and the wall, also on a phone that's held sideways. */
const sizeFor = (width: number, room: number) =>
  Math.min(1.15, Math.max(0.68, width / 900), Math.max(0.5, room / 108));

/**
 * Moves the small pterosaur between its place on top of the wall and the stones. Nothing here
 * redraws React. With `calm` it stays where it is, and only the stones answer.
 */
export function usePecker(calm: boolean) {
  const stage = useRef<HTMLDivElement>(null);
  /** The tip of its beak, from the stage's corner */
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const size = useMotionValue(1);
  /** On its way back it listens to the next tap already. */
  const where = useRef<"home" | "stone" | "back">("home");
  /** Counts its flights, so one that was cut short knows it */
  const flight = useRef(0);
  const transform = useTransform(
    () => `translate(${String(x.get())}px, ${String(y.get())}px) scale(${String(size.get())})`,
  );

  const moves = useMemo(() => {
    const boxOf = (what: string) => {
      const all = stage.current?.getBoundingClientRect();
      const box = stage.current?.querySelector(what)?.getBoundingClientRect();
      if (!all || !box) return null;
      return { left: box.left - all.left, top: box.top - all.top, box };
    };
    const go = (to: { x: number; y: number }, how: How) => {
      animate(x, to.x, how);
      animate(y, to.y, how);
    };
    const perch = () => {
      const at = boxOf("[data-perch]");
      if (!at) return null;
      const s = size.get();
      return { x: at.left - PECKER_FEET.x * s, y: at.top - PECKER_FEET.y * s };
    };
    return {
      /** One stone at a time. False if it's still at the last one. */
      begin: () => {
        if (where.current === "stone") return false;
        where.current = "stone";
        flight.current += 1;
        return true;
      },
      settle: () => {
        const room = boxOf("[data-perch]")?.top ?? 0;
        size.jump(sizeFor(stage.current?.clientWidth ?? 0, room));
        const home = perch();
        if (where.current === "stone" || !home) return;
        if (where.current === "back") go(home, HOME);
        else {
          x.jump(home.x);
          y.jump(home.y);
        }
      },
      /** Fly to a stone and peck at it once. */
      peck: async (stone: number) => {
        const to = boxOf(`[data-stone="${String(stone)}"]`);
        if (calm || !to) return;
        const tip = { x: to.left + to.box.width * AT, y: to.top + to.box.height / 2 };
        go({ x: tip.x + 16, y: tip.y - 4 }, FLY);
        await wait(FLY_MS);
        go(tip, { duration: PECK_MS / 1000, ease: "easeIn" });
        await wait(PECK_MS);
      },
      /** From here on another stone may be tapped. False if that happens before it's home. */
      flyHome: async () => {
        const mine = flight.current;
        const home = perch();
        if (!calm && home) {
          where.current = "back";
          go(home, HOME);
          await wait(HOME_MS);
          if (flight.current !== mine) return false;
        }
        where.current = "home";
        return true;
      },
    };
  }, [calm, x, y, size]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const watch = new ResizeObserver(moves.settle);
    watch.observe(element);
    for (const part of element.querySelectorAll("[data-wall]")) watch.observe(part);
    return () => {
      watch.disconnect();
    };
  }, [moves]);

  return { ...moves, stage, transform };
}
