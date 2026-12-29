import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Side } from "../../../ui/art/EggHalf";
import type { BoardProps } from "../Board";
import { useGame } from "../GameContext";
import { PHRASES } from "../phrases";
import { Question } from "../Question";
import { Stage } from "../Stage";
import { useIsOpen } from "../useIsOpen";
import { Family, type Born } from "./match/Family";
import { familyOf } from "./match/hill";
import { HalfButton, isPlain } from "./match/HalfButton";
import { between, GAP, halvesFor, placesFor } from "./match/halves";
import { Hatching, type Hatched } from "./match/Hatching";
import { meetingAt, nearest } from "./match/meet";
import { deal, refill, takeAway } from "./match/table";
import { SPEAKER } from "./text";
import { wait } from "../wait";
import { useCarry } from "./useCarry";
import { useRoom } from "./useRoom";
import { useSecondTap } from "./useSecondTap";

type Half = { side: Side; id: string };
const isHalf = (a: Half | null, b: Half) => a?.side === b.side && a.id === b.id;
const ROWS = [
  { side: "top", row: "tops", list: "Top halves" },
  { side: "bottom", row: "bottoms", list: "Bottom halves" },
] as const;

/** New halves come when the shell that lay there is gone. */
const REFILL_MS = 1_000;
/** The last baby is home on the hill. */
const HOME_MS = 1_900;

/** One table after the other, each in the order of this round. */
function tablesOf(pairs: BoardProps<"match">["content"]["pairs"], order: readonly string[]) {
  const numberOf = new Map(pairs.map(({ id, table = 1 }) => [id, table]));
  const numbers = [...new Set(numberOf.values())].toSorted((a, b) => a - b);
  return numbers.map((number) => order.filter((id) => numberOf.get(id) === number));
}

/** Two halves of an egg belong together: tap one and then the other, or drag. Then it hatches. */
export function Match(props: BoardProps<"match">) {
  const { content, order, onTry, phase, listen, voice, calm, egg } = props;
  const { pairs } = content;
  const { readsItself } = useGame();
  const texts = useMemo(() => pairs.flatMap(({ left, right }) => [left, right]), [pairs]);
  const [places] = useState(() =>
    placesFor(texts, { width: window.innerWidth, height: window.innerHeight, listen }),
  );
  const [table, setTable] = useState(() => deal(tablesOf(pairs, order), places));
  const [picked, setPicked] = useState<Half | null>(null);
  /** The one that's being moved, by a finger or by itself */
  const [held, setHeld] = useState<Half | null>(null);
  const [over, setOver] = useState<Half | null>(null);
  const [no, setNo] = useState({ count: 0, halves: [] as Half[] });
  const [born, setBorn] = useState<Born[]>([]);
  const [hatching, setHatching] = useState<Hatched[]>([]);
  const { stage, room } = useRoom();
  const carry = useCarry(calm);
  const isSecondTap = useSecondTap();
  const isOpen = useIsOpen();
  /** The button that had the focus has gone, so another one gets it. */
  const focusNext = useRef(false);

  const playing = phase === "playing";
  const party = phase === "finished";
  const halves = useMemo(
    () => halvesFor(texts, places, { ...room, listen }),
    [texts, places, room, listen],
  );
  const plain = isPlain(texts, halves);
  const eachWidth = halves.width + (listen ? SPEAKER : 0);
  const apart = Math.min(32, Math.max(GAP, (room.width / halves.columns - eachWidth) * 0.4));
  const family = useMemo(
    () =>
      familyOf(pairs.length, { width: room.width, strip: halves.family, block: room.block }, party),
    [pairs.length, room.width, room.block, halves.family, party],
  );

  const pairOf = (id: string) => pairs.find((pair) => pair.id === id);
  const textOf = ({ side, id }: Half) =>
    (side === "top" ? pairOf(id)?.left : pairOf(id)?.right) ?? "";
  const spokenOf = (half: Half) =>
    (half.side === "top" ? pairOf(half.id)?.say : null) ?? textOf(half);
  const boxOf = ({ side, id }: Half) =>
    stage.current
      ?.querySelector(`[data-half="${side}"][data-pair="${id}"]`)
      ?.getBoundingClientRect();

  useLayoutEffect(() => {
    if (!focusNext.current) return;
    // Between two tables only empty shells lie there, and they're about to go.
    const next = stage.current?.querySelector<HTMLElement>('[data-half="top"]');
    if (document.activeElement !== document.body || !next) return;
    focusNext.current = false;
    next.focus({ preventScroll: true });
  }, [table, stage]);

  function tap(half: Half, time: number | null) {
    if (!playing || carry.isBusy() || isSecondTap(`${half.side} ${half.id}`, time)) return;
    if (picked && picked.side !== half.side) {
      // This one may have slid a little under the finger. The other one flies.
      carry.put({ x: 0, y: 0 });
      void bring(picked, half);
      return;
    }
    setPicked(half);
    if (readsItself) voice.say(spokenOf(half));
  }

  /** Bring this half to that one, and see if they fit. */
  async function bring(half: Half, to: Half) {
    if (!carry.begin()) return;
    setOver(null);
    setPicked(half);
    setHeld(half);
    const [from, there] = [boxOf(half), boxOf(to)];
    if (from && there) {
      const lies = { x: from.x - carry.x.get(), y: from.y - carry.y.get() };
      await carry.fly(meetingAt({ ...lies, height: from.height }, there, half.side, halves.teeth));
    }
    if (!isOpen()) return;
    const top = half.side === "top" ? half : to;
    if (half.id === to.id) hatch(half, to);
    else {
      onTry(top.id, false);
      setNo(({ count }) => ({ count: count + 1, halves: [half, to] }));
      await carry.moment(430);
      await carry.fly({ x: 0, y: 0 }, 300);
    }
    carry.put({ x: 0, y: 0 });
    setHeld(null);
    setPicked(null);
    carry.end();
  }

  function hatch(half: Half, to: Half) {
    const { id } = half;
    const isLast = born.length === pairs.length - 1;
    const area = stage.current?.getBoundingClientRect();
    const [mine, there] = [boxOf(half), boxOf(to)];
    focusNext.current = stage.current?.contains(document.activeElement) === true;
    setTable((now) => (calm ? refill(takeAway(now, id)) : takeAway(now, id)));
    if (calm || !area || !mine || !there) setBorn([...born, { id, from: null }]);
    else {
      const [top, bottom] = half.side === "top" ? [mine, there] : [there, mine];
      const [left, high] = [there.left - area.left, Math.min(mine.top, there.top) - area.top];
      const place = family.babies[born.length];
      const height = { top: top.height, bottom: bottom.height };
      setHatching((now) => [...now, { id, left, top: high, height }]);
      setBorn([
        ...born,
        {
          id,
          from: {
            x: left + there.width / 2 - (place ? place.left + place.size / 2 : 0),
            y: high + top.height - (area.height - (place?.bottom ?? 0) - (place?.size ?? 0) / 2),
          },
        },
      ]);
      void wait(REFILL_MS).then(() => {
        if (isOpen()) setTable(refill);
      });
    }
    onTry(id, true, isLast && !calm ? wait(HOME_MS) : undefined);
  }

  const first = held ?? picked;
  const cue = first?.side === "top" ? "bottom" : "top";
  return (
    <>
      <Question
        text={PHRASES.whichTwo}
        say={[PHRASES.whichTwo]}
        all={pairs.map(({ why }) => ({ text: PHRASES.whichTwo, why }))}
      />
      <Stage ref={stage} ground={Math.max(0, room.block - 6)}>
        <Family places={family} born={born} party={party} />
        <div style={{ height: halves.family }} className="shrink-0" />
        <div
          data-block
          className={`on-dark relative grid p-[8px] ${halves.beside ? "grid-cols-2" : ""} ${party ? "min-h-[150px]! flex-1" : ""}`}
          style={{
            rowGap: between(room.height),
            [party ? "maxHeight" : "minHeight"]: halves.block,
          }}
        >
          {!party &&
            ROWS.map(({ side, row, list }) => (
              <ul
                key={side}
                aria-label={list}
                className="grid justify-center"
                style={{
                  rowGap: GAP,
                  columnGap: apart,
                  gridTemplateColumns: `repeat(${String(halves.columns)}, auto)`,
                  gridAutoRows: `minmax(${String(halves.height)}px, auto)`,
                }}
              >
                {table[row].map((id, i) => {
                  if (id === null)
                    return (
                      <li
                        key={`empty ${String(i)}`}
                        aria-hidden="true"
                        style={{ width: halves.width }}
                      />
                    );
                  const half = { side, id };
                  const spoken = spokenOf(half);
                  return (
                    <HalfButton
                      key={id}
                      pair={id}
                      subject={egg.subject}
                      side={side}
                      text={textOf(half)}
                      halves={halves}
                      plain={plain}
                      say={listen ? spoken : undefined}
                      picked={isHalf(picked, half)}
                      lit={isHalf(over, half) || (listen && voice.speaking === spoken)}
                      no={no.halves.some((it) => isHalf(it, half)) ? no.count : 0}
                      cue={playing && cue === side}
                      late={calm ? 0 : i * 0.07}
                      asleep={!playing}
                      carry={isHalf(held, half) ? carry : null}
                      scrolls={room.scrolls}
                      onTap={(time) => {
                        tap(half, time);
                      }}
                      onLift={() => playing && !carry.isBusy()}
                      onDrag={(by, isFar) => {
                        carry.put(by);
                        setHeld(half);
                        setOver(isFar ? underneath(half) : null);
                      }}
                      onLetGo={(letGo) => {
                        const to = letGo ? underneath(half) : null;
                        if (to) void bring(half, to);
                        else void putBack();
                      }}
                    />
                  );
                })}
              </ul>
            ))}
        </div>
        {hatching.map((it) => {
          const pair = pairOf(it.id);
          return (
            <Hatching
              key={it.id}
              egg={it}
              subject={egg.subject}
              texts={{ top: pair?.left ?? "", bottom: pair?.right ?? "" }}
              halves={halves}
              plain={plain}
              onGone={() => {
                setHatching((now) => now.filter(({ id }) => id !== it.id));
              }}
            />
          );
        })}
      </Stage>
    </>
  );

  /** The half of the other kind that this one is held over */
  function underneath(half: Half): Half | null {
    const mine = boxOf(half);
    if (!mine) return null;
    const other = half.side === "top" ? "bottom" : "top";
    const all = [...(stage.current?.querySelectorAll<HTMLElement>(`[data-half="${other}"]`) ?? [])];
    const id = nearest(
      mine,
      all.map((it) => ({ id: it.dataset.pair ?? "", box: it.getBoundingClientRect() })),
    );
    return id === null ? null : { side: other, id };
  }

  async function putBack() {
    if (!carry.begin()) return;
    setOver(null);
    await carry.fly({ x: 0, y: 0 }, 300);
    if (!isOpen()) return;
    setHeld(null);
    carry.end();
  }
}
