import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useId, useState } from "react";
import type { Subject } from "../games/content";
import { EGG_SHAPE, PaintedEgg } from "../../ui/art/Egg";
import { SHELLS } from "../../ui/art/shells";
import { LongBody, LongHead } from "../../ui/art/LongNeck";
import { Neck } from "../../ui/art/Neck";
import { Nest } from "../../ui/art/Nest";
import { C, Leaf, range, Stroke } from "../../ui/art/paint";
import { Pecker } from "../../ui/art/Pecker";
import { prefersStillness } from "../../ui/stillness";
import { headTurn, neckPath } from "../games/boards/sort/place";
import type { Step } from "./builds";

type Point = { x: number; y: number };
type Work = Extract<Step, "reading" | "writing" | "checking">;

/** The scene's own paper. The long-neck's tail may be outside of it. */
const PAPER = { width: 560, height: 430 };
const NECK = { shoulder: { x: 110, y: 252 }, scale: 1 };
const EGG = { x: 290, y: 193, scale: 1.4 };

/** From the head to the tip of the brush in its mouth */
const BRUSH = { x: 138, y: 30 };
/** Where the brush goes across the egg: from left to right, and how high */
const ROWS = [
  { from: 308, to: 412, y: 258 },
  { from: 300, to: 420, y: 296 },
  { from: 304, to: 416, y: 334 },
] as const;
const COLOURS = [C.verm, C.plum, C.pink, C.mint] as const;
const WAVE = 7;
const waveAt = (part: number) => Math.sin(part * Math.PI * 6) * WAVE;
const wavePath = ({ from, to, y }: (typeof ROWS)[number]) =>
  range(49)
    .map((i) => {
      const part = i / 48;
      const x = from - 10 + (to - from + 20) * part;
      return `${i ? "L" : "M"}${x.toFixed(1)} ${(y + waveAt(part)).toFixed(1)}`;
    })
    .join("");

/** Where each of them waits, and where it stays for someone who wants less movement */
const HEADS: Record<Work, Point> = {
  reading: { x: 256, y: 92 },
  writing: { x: ROWS[1].from + 40 - BRUSH.x, y: ROWS[1].y - BRUSH.y },
  checking: { x: 214, y: 128 },
};
const BEAKS: Record<Work, Point> = {
  reading: { x: 396, y: 34 },
  writing: { x: 410, y: 34 },
  checking: { x: 410, y: 236 },
};
/** Where the pterosaur tests the shell */
const SPOTS: Point[] = [
  { x: 388, y: 210 },
  { x: 410, y: 240 },
  { x: 418, y: 284 },
];

const SWING = { type: "spring", stiffness: 70, damping: 15 } as const;
const seconds = (duration: number) => ({ duration, ease: "easeInOut" }) as const;

/** Goes on with these moves, one after another and round again, until the step is over. */
function useRound(moves: (isOn: () => boolean) => Promise<unknown>, on: boolean) {
  useEffect(() => {
    if (!on || prefersStillness()) return;
    let going = true;
    const isOn = () => going;
    const go = async () => {
      while (isOn()) await moves(isOn);
    };
    void go();
    return () => {
      going = false;
    };
    // The moves belong to the step. They only start again with another one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
}

type WorkshopProps = {
  step: Work;
  /** How far the egg has got. It never goes back, even if some questions are written again. */
  painted: number;
  /** Whose colours it gets, if we know */ subject?: Subject;
};

/**
 * Two of our animals make the game: the long-neck reads what was asked and paints the egg, and the
 * pterosaur holds the paper and then tests the shell. Each one works only while its step goes on.
 */
export function Workshop({ step, painted, subject }: WorkshopProps) {
  const id = useId();
  const head = usePoint(HEADS[step]);
  const beak = usePoint(BEAKS[step]);
  const stroke = useMotionValue(0);
  // Without any length, its round end would still show as a dot.
  const begun = useTransform(() => (stroke.get() > 0 ? 1 : 0));
  const [rows, setRows] = useState<{ current: number; done: Record<number, string> }>({
    current: 0,
    done: {},
  });
  const row = rows.current % ROWS.length;
  /** Paint that would be lost on this shell becomes cream. */
  const paintOf = (turn: number) => {
    const next = COLOURS[turn % COLOURS.length] ?? COLOURS[0];
    return subject && SHELLS[subject].base === next ? C.shell : next;
  };
  const colour = paintOf(rows.current);

  useEffect(() => {
    void head.goTo(HEADS[step]);
    void beak.goTo(BEAKS[step]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- both stay the same for good
  }, [step]);

  // Line by line, and back to the top
  useRound(async (isOn) => {
    for (const line of range(4)) {
      const y = HEADS.reading.y - 26 + line * 19;
      if (isOn()) await head.goTo({ x: 246, y }, seconds(0.45));
      if (isOn()) await head.goTo({ x: 270, y: y + 3 }, seconds(1.1));
    }
  }, step === "reading");

  // One wave across the egg, then up for another colour
  useRound(async (isOn) => {
    for (const [i, { from, to, y }] of ROWS.entries()) {
      if (!isOn()) return;
      await head.goTo({ x: from - 24 - BRUSH.x, y: y - BRUSH.y }, seconds(0.7));
      if (!isOn()) return;
      stroke.jump(0);
      const stop = stroke.on("change", (part) => {
        head.x.set(from + (to - from) * part - BRUSH.x);
        head.y.set(y + waveAt(part) - BRUSH.y);
      });
      await animate(stroke, 1, seconds(2.1));
      stop();
      if (!isOn()) return;
      setRows(({ current, done }) => ({
        current: current + 1,
        done: { ...done, [i]: paintOf(current) },
      }));
      stroke.jump(0);
      await head.goTo({ x: 176, y: y - 118 }, seconds(0.8));
    }
  }, step === "writing");

  // Tap, tap, and on to the next place
  useRound(async (isOn) => {
    for (const spot of SPOTS) {
      if (isOn()) await beak.goTo({ x: spot.x + 26, y: spot.y - 8 }, seconds(0.7));
      for (let tap = 0; tap < 2; tap += 1) {
        if (isOn()) await beak.goTo(spot, { duration: 0.11, ease: "easeIn" });
        if (isOn()) await beak.goTo({ x: spot.x + 22, y: spot.y - 6 }, seconds(0.24));
      }
      if (isOn()) await beak.goTo({ x: spot.x + 26, y: spot.y - 12 }, seconds(0.9));
    }
  }, step === "checking");

  const neck = useTransform(() => neckPath(NECK, { x: head.x.get(), y: head.y.get() }, 1));
  const headAt = useTransform(() => {
    const at = { x: head.x.get(), y: head.y.get() };
    return `translate(${String(at.x)}px, ${String(at.y)}px) rotate(${String(headTurn(NECK, at, 1) * 0.4)}deg)`;
  });
  const beakAt = useTransform(
    () => `translate(${String(beak.x.get())}px, ${String(beak.y.get())}px) scale(0.8)`,
  );

  return (
    <div
      aria-hidden="true"
      data-testid="workshop"
      data-step={step}
      className="relative"
      style={{ aspectRatio: `${String(PAPER.width)} / ${String(PAPER.height)}` }}
    >
      <div className="absolute bottom-[4%] left-[43.7%] w-[41%]">
        <Nest>
          <span className="relative left-1/2 block w-[132%] -translate-x-1/2">
            <PaintedEgg painted={painted} hatched={false} subject={subject} />
          </span>
        </Nest>
      </div>
      <svg
        viewBox={`0 0 ${String(PAPER.width)} ${String(PAPER.height)}`}
        className="absolute inset-0 size-full overflow-visible"
      >
        <defs>
          <clipPath id={`${id}egg`}>
            <path
              d={EGG_SHAPE}
              transform={`translate(${String(EGG.x)} ${String(EGG.y)}) scale(${String(EGG.scale)})`}
            />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}egg)`} fill="none" strokeWidth="9" strokeLinecap="round">
          {ROWS.map((each, i) => (
            <path key={each.y} d={wavePath(each)} stroke={rows.done[i] ?? "none"} />
          ))}
          {step === "writing" && (
            <motion.path
              d={wavePath(ROWS[row] ?? ROWS[0])}
              stroke={colour}
              style={{ pathLength: stroke, opacity: begun }}
            />
          )}
        </g>
        <g transform="translate(-36 190)">
          <LongBody />
        </g>
        <Neck path={neck} scale={1} />
        <motion.g style={{ transform: headAt }}>
          {step === "writing" && <Brush colour={colour} />}
          <LongHead mood="calm" />
        </motion.g>
        <motion.g style={{ transform: beakAt }}>
          {step !== "checking" && <Letter />}
          <Pecker mood="calm" flying />
        </motion.g>
      </svg>
    </div>
  );
}

/** Something that moves without React */
function usePoint(start: Point) {
  const x = useMotionValue(start.x);
  const y = useMotionValue(start.y);
  return {
    x,
    y,
    goTo: (to: Point, how: Parameters<typeof animate>[2] = SWING) => {
      if (prefersStillness()) {
        x.jump(to.x);
        y.jump(to.y);
        return Promise.resolve();
      }
      return Promise.all([animate(x, to.x, how as never), animate(y, to.y, how as never)]);
    },
  };
}

const Brush = ({ colour }: { colour: string }) => (
  <>
    <Stroke d="M44 13L112 25" c={C.yolk} width={7} />
    <Stroke d="M104 23.5L114 25.3" c={C.wine} width={9} />
    <Leaf x={112} y={25} turn={100} size={0.95} c={colour} />
  </>
);

/** What the parent asked for. It hangs from the beak. */
const Letter = () => (
  <g transform="scale(1.15) rotate(-3)">
    <path
      d="M-58 2C-30 -3 30 -3 60 3C57 40 60 90 58 134C20 130 -20 138 -60 132C-56 90 -61 44 -58 2Z"
      fill={C.shell}
    />
    <g opacity=".75">
      <Stroke d="M-42 28H38M-42 50H44M-42 72H26M-42 94H36" c={C.wine} width={5} />
    </g>
    <Leaf x={34} y={122} turn={0} size={0.55} c={C.verm} />
  </g>
);
