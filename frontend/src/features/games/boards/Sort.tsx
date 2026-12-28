import { motion } from "motion/react";
import { useLayoutEffect, useMemo, useState } from "react";
import { LongBody, LongHead, type Mood } from "../../../ui/art/LongNeck";
import type { BoardProps } from "../Board";
import { PHRASES } from "../phrases";
import { Question } from "../Question";
import { inOrder } from "../shuffle";
import { Stage } from "../Stage";
import { useIsOpen } from "../useIsOpen";
import { CarriedEgg } from "./sort/CarriedEgg";
import { nestUnder, ROOM } from "./sort/place";
import { SortNest } from "./sort/SortNest";
import { useNeck } from "./sort/useNeck";
import { usePlace } from "./sort/usePlace";
import { useSecondTap } from "./useSecondTap";

/** How the neck is painted: stripes along its length, in the dinosaur's own size. */
const STRIPES = [
  { colour: "stroke-plum", width: 48, dashes: [], cap: "round" },
  { colour: "stroke-verm", width: 48, dashes: [0, 58, 5, 9, 5, 13], cap: "butt" },
  { colour: "stroke-yolk", width: 48, dashes: [0, 65, 5, 20], cap: "butt" },
  { colour: "stroke-pink", width: 9, dashes: [0, 45], shift: -39, cap: "round" },
] as const;

type News = { nest: string; at: number; isRight: boolean };

/** A long-neck carries each egg to its nest: tap the nest, or drag the egg. */
export function Sort({
  content,
  order,
  onTry,
  phase,
  listen,
  voice,
  calm,
  egg,
}: BoardProps<"sort">) {
  const { groups } = content;
  const items = useMemo(() => inOrder(content.items, order), [content, order]);
  const labels = useMemo(() => groups.map(({ label }) => label), [groups]);
  const { stage, place, layout } = usePlace(labels, listen);
  const neck = useNeck(place, calm);
  const isOpen = useIsOpen();
  const isSecondTap = useSecondTap();
  const [at, setAt] = useState(0);
  /** How many eggs are in each nest */
  const [home, setHome] = useState<Record<string, number>>({});
  const [mood, setMood] = useState<Mood>("calm");
  const [news, setNews] = useState<News | null>(null);
  /** The nest under the egg while it's being dragged */
  const [over, setOver] = useState<string | null>(null);
  const [landed, setLanded] = useState(false);

  const item = items[at];
  const playing = phase === "playing";
  const { settle } = neck;
  useLayoutEffect(() => {
    settle(place);
  }, [settle, place]);

  async function choose(nest: string) {
    if (!playing || !item || !neck.begin()) return;
    setOver(null);
    const inNest = home[nest] ?? 0;
    await neck.drop(nest, inNest);
    if (!isOpen()) return;
    const isRight = item.group === nest;
    setNews((last) => ({ nest, isRight, at: (last?.at ?? 0) + 1 }));
    if (isRight) await comeHome(nest, inNest);
    else {
      setMood("puzzled");
      onTry(item.id, false);
      await neck.hopBack();
    }
    neck.end();
  }

  async function comeHome(nest: string, inNest: number) {
    if (!item) return;
    setHome({ ...home, [nest]: inNest + 1 });
    setLanded(true);
    setMood("happy");
    if (at === items.length - 1) {
      onTry(item.id, true, neck.cheer());
      return;
    }
    onTry(item.id, true);
    await neck.fetch(() => {
      if (!isOpen()) return;
      setAt(at + 1);
      setLanded(false);
      setMood("calm");
    });
  }

  const { scale } = place;
  return (
    <>
      {item && (
        <Question
          text={item.text}
          hint={PHRASES.whichNest}
          say={[item.say ?? item.text]}
          help={[PHRASES.whichNest, ...labels]}
        />
      )}
      <Stage ref={stage} ground={place.ground}>
        <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
          <g
            transform={`translate(${String(place.body.x)} ${String(place.body.y)}) scale(${String(scale)})`}
          >
            <LongBody />
          </g>
        </svg>
        <ul
          aria-label="Nests"
          className="relative mx-auto grid w-full max-w-[940px] items-start gap-y-1 pt-[160px] sideways:pt-[136px] pb-2"
          style={{
            gridTemplateColumns: `repeat(${String(layout.columns)}, minmax(0, 1fr))`,
            paddingInline: ROOM.sides,
            columnGap: ROOM.between,
          }}
        >
          {groups.map(({ id, label }) => (
            <SortNest
              key={id}
              id={id}
              label={label}
              size={layout.size}
              beside={layout.beside}
              egg={egg}
              eggs={home[id] ?? 0}
              listen={listen}
              hatched={phase === "finished"}
              lit={over === id || (playing && voice.speaking === label)}
              news={news?.nest === id ? news : null}
              asleep={!playing}
              onChoose={(time) => {
                if (!neck.isBusy() && !isSecondTap(id, time)) void choose(id);
              }}
              onThink={(about) => {
                if (!playing || neck.isBusy()) return;
                if (about) neck.lean(id);
                else neck.rest();
              }}
            />
          ))}
        </ul>
        {playing && item && (
          <CarriedEgg
            egg={egg}
            text={item.text}
            scale={place.eggScale}
            transform={neck.egg}
            hidden={landed}
            onHear={
              listen
                ? () => {
                    voice.say(item.say ?? item.text);
                  }
                : undefined
            }
            onLift={() => !neck.isBusy()}
            onDrag={(finger, _, isFar) => {
              neck.follow(finger);
              setOver(isFar ? nestUnder(place, finger) : null);
            }}
            onLetGo={(finger) => {
              const nest = finger && nestUnder(place, finger);
              setOver(null);
              if (nest) void choose(nest);
              else neck.rest();
            }}
          />
        )}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
          fill="none"
        >
          {STRIPES.map(({ colour, width, dashes, cap, ...rest }) => (
            <motion.path
              key={colour}
              d={neck.neck}
              className={colour}
              strokeWidth={width * scale}
              strokeLinecap={cap}
              strokeDasharray={dashes.map((dash) => dash * scale).join(" ")}
              strokeDashoffset={"shift" in rest ? rest.shift * scale : undefined}
            />
          ))}
          <motion.g style={{ transform: neck.head }}>
            <LongHead mood={phase === "finished" ? "happy" : mood} />
          </motion.g>
        </svg>
      </Stage>
    </>
  );
}
