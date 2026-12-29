import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Mood } from "../../../ui/art/LongNeck";
import { Runner } from "../../../ui/art/Runner";
import type { BoardProps } from "../Board";
import { PHRASES } from "../phrases";
import { Question } from "../Question";
import { Stage } from "../Stage";
import { useIsOpen } from "../useIsOpen";
import { Flower, type FlowerState } from "./quick/Flower";
import { HomeNest } from "./quick/HomeNest";
import { Meadow } from "./quick/Meadow";
import { FLOWERS } from "./quick/place";
import { Stems } from "./quick/Stems";
import { usePlace } from "./quick/usePlace";
import { useQuestions } from "./quick/useQuestions";
import { useRunner } from "./quick/useRunner";

const NOTHING: string[] = [];

/**
 * A small dinosaur runs home through the meadow, from flower to flower. Tap the right flower and it
 * runs on. There's no clock: it waits for as long as the child likes.
 */
export function Quick({ content, order, onTry, phase, listen, voice, calm }: BoardProps<"quick">) {
  const questions = useQuestions(content, order);
  const [at, setAt] = useState(0);
  const now = questions[at];
  const choices = now?.choices ?? NOTHING;
  const { stage, place, layout, sizes } = usePlace(choices);
  const runner = useRunner(calm);
  const isOpen = useIsOpen();
  /** The right flower, once it's found */
  const [won, setWon] = useState<number | null>(null);
  /** The flowers that were tapped and weren't right. They rest until the next question. */
  const [resting, setResting] = useState<number[]>([]);
  const [mood, setMood] = useState<Mood>("calm");
  /** The flowers go out of the picture, because the dinosaur runs on. */
  const [leaving, setLeaving] = useState(false);
  const [arrived, setArrived] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  /** The keyboard is on a flower, so it goes to the first one of the next question. */
  const wasOnRow = useRef(false);

  const playing = phase === "playing";
  const isHome = arrived || phase === "finished";
  const { settle } = runner;
  useLayoutEffect(() => {
    settle(place, isHome);
  }, [settle, place, isHome]);
  useLayoutEffect(() => {
    if (wasOnRow.current) row.current?.querySelector("button")?.focus({ preventScroll: true });
    wasOnRow.current = false;
  }, [at]);

  async function choose(flower: number) {
    if (!playing || !now || won !== null || resting.includes(flower) || !runner.begin()) return;
    await runner.leapTo(flower);
    if (!isOpen()) return;
    if (choices[flower] === now.right) {
      await runOn(now.item.id, flower);
      return;
    }
    // On the page before the next tap can come, so this flower can't count twice.
    flushSync(() => {
      setResting([...resting, flower]);
      setMood("puzzled");
    });
    onTry(now.item.id, false);
    if ((await runner.hopBack()) && isOpen()) setMood("calm");
  }

  async function runOn(id: string, flower: number) {
    setWon(flower);
    setMood("happy");
    const leave = () => {
      if (isOpen()) setLeaving(true);
    };
    if (at === questions.length - 1) {
      const home = runner.runHome(leave, () => {
        if (isOpen()) setArrived(true);
      });
      onTry(id, true, home);
      await home;
      return;
    }
    onTry(id, true);
    await runner.runOn(leave, () => {
      if (isOpen()) showNext();
    });
  }

  function showNext() {
    wasOnRow.current = row.current?.contains(document.activeElement) === true;
    // From here on a tap is for the next question, so its flowers have to be there.
    flushSync(() => {
      setAt(at + 1);
      setWon(null);
      setResting([]);
      setLeaving(false);
      setMood("calm");
    });
  }

  const stateOf = (flower: number): FlowerState => {
    if (won === flower) return "right";
    return resting.includes(flower) ? "resting" : "open";
  };
  return (
    <>
      {now && (
        <Question
          text={now.item.ask}
          hint={PHRASES.whichFlower}
          say={[now.item.say ?? now.item.ask, ...choices]}
          help={[PHRASES.whichFlower]}
          again={[now.item.say ?? now.item.ask]}
          all={content.items.map(({ ask, why }) => ({ text: ask, why }))}
        />
      )}
      <Stage ref={stage} ground={place.ground}>
        <Meadow run={runner.run} band="far" bottom={place.ground - 8} />
        <Meadow run={runner.run} band="near" bottom={2} />
        {!isHome && (
          <div className={leaving ? "-translate-x-24 opacity-0 transition duration-250" : ""}>
            <Stems place={place} />
            <ul
              ref={row}
              data-row
              aria-label="Flowers"
              className="relative mx-auto grid w-full max-w-[980px] items-end gap-y-11 px-3 pt-[clamp(110px,13vw,170px)] pb-5 sideways:pt-[88px] sideways:pb-4 [@media(min-height:760px)]:pb-12"
              style={{
                columnGap: FLOWERS.gap,
                gridTemplateColumns: `repeat(${String(layout.columns)}, minmax(0, 1fr))`,
              }}
            >
              {choices.map((text, i) => (
                <Flower
                  key={`${now?.item.id ?? ""} ${String(i)}`}
                  i={i}
                  text={text}
                  size={layout.size}
                  width={sizes[i]?.width ?? 0}
                  height={sizes[i]?.height ?? 0}
                  state={stateOf(i)}
                  listen={listen}
                  lit={playing && voice.speaking === text}
                  asleep={!playing}
                  onChoose={() => void choose(i)}
                />
              ))}
            </ul>
          </div>
        )}
        <div data-path className="h-[clamp(116px,12vw,158px)] shrink-0 sideways:h-[76px]" />
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible"
        >
          <motion.g style={{ transform: runner.transform }}>
            <Runner pose={runner.pose} mood={phase === "finished" ? "happy" : mood} />
          </motion.g>
        </svg>
        {isHome && <HomeNest scale={place.scale} />}
      </Stage>
    </>
  );
}
