import { wait } from "../../wait";
import {
  animate,
  useMotionValue,
  useTransform,
  type AnimationPlaybackControls,
} from "motion/react";
import { useMemo, useRef, useState } from "react";
import type { Pose } from "../../../../ui/art/Runner";
import { landOn, leapAt, type Place, type Point } from "./place";

const LEAP_MS = 330;
const CHEER_MS = 300;
const BACK_MS = 380;
/** It runs on while the next flowers open, so nobody has to wait for it. */
const RUN_MS = 1_000;
const LAST_RUN_MS = 1_400;
const LAST_LOOK_MS = 900;
/** How far the meadow goes by for each right answer, in pixels. The way home is twice as far. */
const STEP = 420;

/** In the nest, in the middle of the meadow */
const nestIn = ({ width, height, scale }: Place): Point => ({
  x: width / 2,
  y: height - 46 * scale,
});

/**
 * Moves the small dinosaur, and the meadow it runs through. Where it is doesn't redraw React; only
 * its pose does. With `calm`, everything is simply there.
 */
export function useRunner(calm: boolean) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const size = useMotionValue(1);
  /** How far it has run. The meadow moves the other way. */
  const run = useMotionValue(0);
  /** On its way back it listens to the next tap already. */
  const where = useRef<"home" | "flower" | "back">("home");
  /** Counts its jumps, so one that was cut short knows it */
  const jump = useRef(0);
  const leaping = useRef<AnimationPlaybackControls | null>(null);
  const here = useRef<Place | null>(null);
  const [pose, setPose] = useState<Pose>("stand");
  const transform = useTransform(
    () => `translate(${String(x.get())}px, ${String(y.get())}px) scale(${String(size.get())})`,
  );

  const moves = useMemo(() => {
    const moment = (ms: number) => (calm ? Promise.resolve() : wait(ms));
    const put = (to: Point) => {
      x.jump(to.x);
      y.jump(to.y);
    };
    /** `end` is asked each time, because the page may change size on the way. */
    const leap = async (end: (place: Place) => Point | undefined, ms: number) => {
      const to = () => here.current && end(here.current);
      const first = to();
      if (!first) return;
      if (calm) {
        put(first);
        return;
      }
      const from = { x: x.get(), y: y.get() };
      setPose("leap");
      leaping.current?.stop();
      leaping.current = animate(0, 1, {
        duration: ms / 1000,
        ease: [0.35, 0.1, 0.6, 0.95],
        onUpdate: (t) => {
          put(leapAt(from, to() ?? first, t, size.get()));
        },
      });
      await wait(ms);
    };
    const leapHome = () => leap(({ home }) => home, BACK_MS);
    const passBy = (far: number, ms: number) => {
      const to = run.get() + far;
      if (calm) run.jump(to);
      else animate(run, to, { duration: ms / 1000, ease: [0.3, 0.2, 0.3, 1] });
    };

    return {
      /** One flower at a time. False if it's still at the last one. */
      begin: () => {
        if (where.current === "flower") return false;
        where.current = "flower";
        jump.current += 1;
        return true;
      },
      /** The stage has another size. */
      settle: (place: Place, isHome: boolean) => {
        here.current = place;
        size.jump(place.scale);
        if (where.current === "home") put(isHome ? nestIn(place) : place.home);
      },
      leapTo: async (flower: number) => {
        // With less movement it stays on the ground. The flower itself gives the answer.
        if (calm) return;
        await leap((place) => landOn(place, flower), LEAP_MS);
      },
      /**
       * It isn't that one. Back down, and nothing is lost. From here on another flower may be
       * tapped. False if that happens before it's down.
       */
      hopBack: async () => {
        const mine = jump.current;
        const isCutShort = () => jump.current !== mine;
        where.current = "back";
        await moment(CHEER_MS / 2);
        if (isCutShort()) return false;
        await leapHome();
        if (isCutShort()) return false;
        where.current = "home";
        setPose("stand");
        return true;
      },
      /** Down again, and off through the meadow. `leave` and `swap` are for the flowers. */
      runOn: async (leave: () => void, swap: () => void) => {
        await moment(CHEER_MS);
        leave();
        passBy(STEP, RUN_MS);
        await leapHome();
        if (!calm) setPose("run");
        swap();
        where.current = "home";
        // Someone quick may be on the next flower before the run is over.
        const mine = jump.current;
        await moment(RUN_MS - BACK_MS);
        if (jump.current === mine) setPose("stand");
      },
      /** The last run. `arrive` is the moment its nest comes into the picture. */
      runHome: async (leave: () => void, arrive: () => void) => {
        await moment(CHEER_MS);
        leave();
        passBy(STEP * 2, LAST_RUN_MS);
        await leapHome();
        if (!calm) setPose("run");
        arrive();
        await moment(LAST_RUN_MS - BACK_MS);
        await leap(nestIn, BACK_MS);
        where.current = "home";
        setPose("stand");
        await moment(LAST_LOOK_MS);
      },
    };
  }, [calm, x, y, size, run]);

  return { ...moves, transform, run, pose };
}
