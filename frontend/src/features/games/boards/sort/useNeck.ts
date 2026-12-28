import { wait } from "../../wait";
import { animate, useMotionValue, useTransform, type ValueAnimationTransition } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import {
  headAbove,
  headTurn,
  landingIn,
  mouthOf,
  neckPath,
  sideOf,
  sideOfNest,
  type Place,
} from "./place";

type Point = { x: number; y: number };

type How = ValueAnimationTransition<number>;

/** A long neck: heavy, and it swings a little past where it goes. */
const SWING: How = { type: "spring", stiffness: 120, damping: 15 };
/** Under a finger it has to keep up. */
const FOLLOW: How = { type: "spring", stiffness: 520, damping: 38 };
const FALL: How = { duration: 0.28, ease: "easeIn" };
const HOP: How = { duration: 0.32, ease: "easeOut" };
const SWING_MS = 430;
const FALL_MS = 280;
const HOP_MS = 330;

/**
 * Moves the long-neck's head and the egg in its mouth. Nothing here redraws React: these values go
 * straight to the drawing. With `calm`, everything is simply there.
 */
export function useNeck(place: Place, calm: boolean) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const face = useMotionValue(1);
  /** The middle of the egg's top, from the stage's corner */
  const eggX = useMotionValue(0);
  const eggY = useMotionValue(0);
  const eggSize = useMotionValue(1);
  /** In its mouth, the egg goes where the head goes. */
  const isHeld = useRef(true);
  const busy = useRef(false);
  const here = useRef(place);
  /** The stage got another size in the middle of a move. */
  const isElsewhere = useRef(false);

  const neck = useTransform(() => neckPath(place, { x: x.get(), y: y.get() }, face.get()));
  const head = useTransform(() => {
    const at = { x: x.get(), y: y.get() };
    const turn = headTurn(place, at, face.get());
    return `translate(${String(at.x)}px, ${String(at.y)}px) rotate(${String(turn)}deg) scale(${String(face.get() * place.scale)}, ${String(place.scale)})`;
  });
  const egg = useTransform(
    () =>
      `translate(${String(eggX.get())}px, ${String(eggY.get())}px) scale(${String(eggSize.get())})`,
  );

  const moves = useMemo(() => {
    const go = (value: typeof x, to: number, how: How) => {
      if (calm) value.jump(to);
      else animate(value, to, how);
    };
    const moment = (ms: number) => (calm ? Promise.resolve() : wait(ms));
    const swingTo = (to: Point, side = 1, how = SWING) => {
      go(face, side, { duration: 0.25 });
      go(x, to.x, how);
      go(y, to.y, how);
    };
    const keepEggInMouth = () => {
      if (!isHeld.current) return;
      const at = mouthOf(here.current, { x: x.get(), y: y.get() }, face.get());
      eggX.set(at.x);
      eggY.set(at.y);
    };
    const eggHeight = () => 130 * here.current.eggScale;
    const goToRest = () => {
      isElsewhere.current = false;
      x.jump(here.current.rest.x);
      y.jump(here.current.rest.y);
      face.jump(1);
      keepEggInMouth();
    };

    return {
      /** One move at a time. False if the last one isn't over. */
      begin: () => {
        if (busy.current) return false;
        busy.current = true;
        return true;
      },
      end: () => {
        busy.current = false;
        if (isElsewhere.current) goToRest();
      },
      isBusy: () => busy.current,
      keepEggInMouth,
      /** The stage has another size. */
      settle: (next: Place) => {
        here.current = next;
        if (busy.current) isElsewhere.current = true;
        else goToRest();
      },
      rest: () => {
        swingTo(here.current.rest);
      },
      /** Bend towards a nest that someone is thinking about. Not down: the egg would cover its pile. */
      lean: (nest: string) => {
        const { rest, nests } = here.current;
        const to = nests[nest];
        if (to) swingTo({ x: rest.x + (to.x - rest.x) * 0.6, y: rest.y });
      },
      follow: (finger: Point) => {
        const { scale, eggScale } = here.current;
        const at = { x: finger.x, y: finger.y - 70 * eggScale - 12 * scale };
        const side = sideOf(here.current, at.x);
        swingTo(headAbove(here.current, at, side), side, FOLLOW);
      },
      /** Bring the egg over a nest that has so many eggs, and let go. */
      drop: async (nest: string, eggs: number) => {
        const to = here.current.nests[nest];
        if (!to) return;
        const side = sideOfNest(here.current, to.x);
        const above = { x: to.x, y: to.y - eggHeight() * 0.95 };
        swingTo(headAbove(here.current, above, side), side);
        await moment(SWING_MS);
        isHeld.current = false;
        const landing = landingIn(to, eggs);
        go(eggX, landing.x, FALL);
        go(eggY, landing.y, FALL);
        go(eggSize, landing.size / (100 * here.current.eggScale), FALL);
        await moment(FALL_MS);
      },
      /** It didn't belong there. The egg hops back up, and nothing is lost. */
      hopBack: async () => {
        const at = mouthOf(here.current, { x: x.get(), y: y.get() }, face.get());
        go(eggX, at.x, HOP);
        go(eggY, at.y, HOP);
        go(eggSize, 1, HOP);
        await moment(HOP_MS);
        isHeld.current = true;
        keepEggInMouth();
        swingTo(here.current.rest);
        await moment(SWING_MS / 2);
      },
      /** Up again, with the next egg. `swap` is the moment to show that one. */
      fetch: async (swap: () => void) => {
        await moment(HOP_MS);
        swap();
        eggSize.jump(calm ? 1 : 0);
        isHeld.current = true;
        keepEggInMouth();
        go(eggSize, 1, { type: "spring", stiffness: 260, damping: 14, delay: 0.12 });
        swingTo(here.current.rest);
        await moment(SWING_MS / 2);
      },
      /** Head high: every egg is home. */
      cheer: async () => {
        const { rest, width } = here.current;
        await moment(HOP_MS);
        swingTo({ x: Math.min(rest.x, width * 0.5), y: rest.y - 8 });
        await moment(HOP_MS * 2);
      },
    };
  }, [calm, x, y, face, eggX, eggY, eggSize]);

  useEffect(() => {
    const stops = [x, y, face].map((value) => value.on("change", moves.keepEggInMouth));
    return () => {
      for (const stop of stops) stop();
    };
  }, [x, y, face, moves]);

  return { ...moves, neck, head, egg };
}
