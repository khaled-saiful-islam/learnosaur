import { motion } from "motion/react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { DINOSAURS } from "../../../ui/art/Avatar";
import { Cliff } from "../../../ui/art/Cliff";
import { Fossil } from "../../../ui/art/Fossils";
import type { Mood } from "../../../ui/art/LongNeck";
import { Pecker } from "../../../ui/art/Pecker";
import type { BoardProps } from "../Board";
import { PHRASES } from "../phrases";
import { Question } from "../Question";
import { inOrder } from "../shuffle";
import { Stage } from "../Stage";
import { useIsOpen } from "../useIsOpen";
import { useReadAloud } from "../useReadAloud";
import { longestOf, Stone } from "./spot/Stone";
import { usePecker } from "./spot/usePecker";
import { useReadingTime } from "./spot/useReadingTime";

/** How high the ground is that the wall stands on */
const GROUND = 64;

/**
 * Each line is cut in a stone of a wall. Tap the one with the mistake: it falls out, and behind it
 * are the right line and a fossil that wakes up. The lines are never shuffled: they can be steps.
 */
export function Spot({ content, order, onTry, phase, listen, voice, calm }: BoardProps<"spot">) {
  const items = useMemo(() => inOrder(content.items, order), [content, order]);
  const { stage, transform, ...pecker } = usePecker(calm);
  const time = useReadingTime(voice.speaking);
  const isOpen = useIsOpen();
  const wall = useRef<HTMLUListElement>(null);
  /** The keyboard is on a stone, so it goes to the first one of the next item. */
  const wasOnWall = useRef(false);
  const [at, setAt] = useState(0);
  const [found, setFound] = useState(false);
  /** How often each stone without a mistake was tapped */
  const [shaken, setShaken] = useState<Record<number, number>>({});
  const [mood, setMood] = useState<Mood>("calm");
  const [flying, setFlying] = useState(false);

  const item = items[at];
  const playing = phase === "playing";
  const finished = phase === "finished";
  useReadAloud(found && item ? `fix ${item.id}` : "", () => (found && item ? [item.fix] : []));
  useLayoutEffect(() => {
    if (wasOnWall.current) wall.current?.querySelector("button")?.focus({ preventScroll: true });
    wasOnWall.current = false;
  }, [at]);

  async function choose(stone: number) {
    if (!playing || !item) return;
    if (found) {
      time.goOn();
      return;
    }
    if (shaken[stone]) {
      shake(stone);
      return;
    }
    if (!pecker.begin()) return;
    setFlying(!calm);
    await pecker.peck(stone);
    if (!isOpen()) return;
    if (stone === item.wrong) {
      await open(item);
      return;
    }
    // On the page before the next tap can come, so this stone can't count twice.
    flushSync(() => {
      shake(stone);
      setMood("puzzled");
    });
    onTry(item.id, false);
    await flyHome();
  }

  const shake = (stone: number) => {
    setShaken((all) => ({ ...all, [stone]: (all[stone] ?? 0) + 1 }));
  };

  async function flyHome() {
    if (!(await pecker.flyHome()) || !isOpen()) return;
    setFlying(false);
    setMood("calm");
  }

  async function open({ id, fix }: { id: string; fix: string }) {
    flushSync(() => {
      setFound(true);
      setMood("happy");
    });
    const isRead = time.read(fix);
    onTry(id, true, isRead);
    await flyHome();
    await isRead;
    // The last one stays until the wall falls.
    if (!isOpen() || at === items.length - 1) return;
    wasOnWall.current = wall.current?.contains(document.activeElement) === true;
    setAt(at + 1);
    setFound(false);
    setShaken({});
  }

  /** The wall has room for three, so it seldom changes from one question to the next. */
  const rows = Math.min(3, Math.max(...items.map(({ lines }) => lines.length)));
  const awake = items.slice(0, finished ? items.length : at);
  return (
    <>
      {item && (
        <Question
          text={item.ask}
          hint={PHRASES.whichStone}
          say={[item.say ?? item.ask, ...item.lines]}
          help={[PHRASES.whichStone]}
          again={[item.say ?? item.ask]}
          all={content.items.map(({ ask, why }) => ({ text: ask, why }))}
        />
      )}
      <Stage ref={stage} ground={GROUND}>
        <div
          data-wall
          className="relative isolate mx-auto mt-[clamp(104px,9vw,128px)] mb-5 w-[min(100%-16px,680px)] px-3 pt-9 pb-5 short:mt-[80px] short:mb-[10px] short:pt-[26px] short:pb-3 sideways:mt-[60px] sideways:mb-1 sideways:pt-[22px] sideways:pb-2 sm:px-8"
        >
          <Cliff />
          <span data-perch className="absolute -top-1 right-[16%]" />
          <span
            aria-hidden="true"
            className="absolute right-[34%] bottom-[calc(100%-2px)] left-[4%] flex flex-wrap-reverse items-end pr-3 sm:left-[6%]"
          >
            {/* Two rows at most, however many there are */}
            {awake.map(({ id }, i) => (
              <motion.span
                key={id}
                layoutId={id}
                transition={
                  calm ? { duration: 0 } : { type: "spring", stiffness: 130, damping: 17 }
                }
                className="-mt-1.5 -mr-3 block max-w-16"
                style={{ width: `calc(${String(100 / Math.ceil(items.length / 2))}% + 11px)` }}
              >
                <span
                  className={`block ${finished ? "animate-hop" : ""}`}
                  style={{ animationDelay: `${String(i * 0.09)}s` }}
                >
                  <Fossil kind={i} state="awake" />
                </span>
              </motion.span>
            ))}
          </span>
          {finished ? (
            <Sleeper />
          ) : (
            <ul
              ref={wall}
              aria-label="Stones"
              // A tap only goes on now, also on the last one.
              data-go-on={found ? "" : undefined}
              className="@container relative grid auto-rows-[minmax(var(--row),auto)] content-end gap-3.5 [--row:clamp(84px,10.5vh,124px)] short:gap-[10px] short:[--row:64px] sideways:gap-2 sideways:[--row:56px] [@media(min-height:760px)]:min-h-[calc(var(--rows)*(var(--row)+14px)-14px)]"
              style={{ ["--rows" as string]: rows }}
            >
              {item?.lines.map((line, stone) => (
                <Stone
                  key={`${item.id} ${String(stone)}`}
                  stone={stone}
                  line={line}
                  fix={found && stone === item.wrong ? item.fix : null}
                  longest={longestOf([...item.lines, item.fix])}
                  fossil={{ id: item.id, kind: at }}
                  shaken={shaken[stone] ?? 0}
                  listen={listen}
                  lit={playing && voice.speaking === line}
                  asleep={!playing}
                  calm={calm}
                  onChoose={() => void choose(stone)}
                />
              ))}
            </ul>
          )}
        </div>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible"
        >
          <motion.g style={{ transform }}>
            <Pecker mood={finished ? "happy" : mood} flying={flying} />
          </motion.g>
        </svg>
      </Stage>
    </>
  );
}

/** Behind the whole wall, someone much bigger was asleep. */
const Sleeper = () => (
  <span
    aria-hidden="true"
    className="block overflow-hidden rounded-[46%_54%_12px_16px/70%_64%_10px_12px] bg-plum pt-8"
  >
    <span className="animate-rise mx-auto block h-[clamp(150px,30vw,250px)] w-[78%]">
      {DINOSAURS.trike.picture}
    </span>
  </span>
);
