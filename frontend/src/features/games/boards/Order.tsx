import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { BoardProps } from "../Board";
import { PHRASES } from "../phrases";
import { Question } from "../Question";
import { inOrder, shuffled } from "../shuffle";
import { Stage } from "../Stage";
import { useIsOpen } from "../useIsOpen";
import { LoosePlate } from "./order/LoosePlate";
import { OnItsBack, type Walk } from "./order/OnItsBack";
import { GAP, rowFor } from "./order/row";
import { wait } from "../wait";
import { useCarry } from "./useCarry";
import type { Point } from "./useDrag";
import { useRoom } from "./useRoom";
import { useSecondTap } from "./useSecondTap";

const RIPPLE_MS = 1_250;
const GO_MS = 850;
const COME_MS = 950;
/** The last row stays, and there's time to see it. */
const LAST_MS = 1_500;

/** A stegosaurus has lost its plates. The child puts them on in the right order, from the tail. */
export function Order(props: BoardProps<"order">) {
  const { content, order, onTry, onStep, phase, listen, voice, calm } = props;
  const items = useMemo(() => inOrder(content.items, order), [content, order]);
  /** How the plates of each row lie on the ground: never in the right order */
  const [lying] = useState(
    () => new Map(content.items.map(({ id, cards }) => [id, shuffled(cards, cards)])),
  );
  const [at, setAt] = useState(0);
  /** How many are on its back. Only right ones stay there. */
  const [placed, setPlaced] = useState(0);
  const [held, setHeld] = useState<string | null>(null);
  const [isOver, setIsOver] = useState(false);
  const [no, setNo] = useState({ count: 0, card: "" });
  const [walk, setWalk] = useState<Walk>("stays");
  /** The place where a wrong plate has been counted. Another one there is the same try. */
  const missed = useRef(-1);
  /** The button that had the focus has gone, so another one gets it. */
  const focusNext = useRef(false);
  const { stage, room } = useRoom();
  const carry = useCarry(calm);
  const isSecondTap = useSecondTap();
  const isOpen = useIsOpen();

  const playing = phase === "playing";
  const item = items[at];
  const cards = item?.cards ?? [];
  const isFull = cards.length > 0 && placed === cards.length;
  const mixed = item ? (lying.get(item.id) ?? cards) : [];
  const row = useMemo(
    () =>
      rowFor(
        content.items.map((it) => it.cards),
        { ...room, listen },
      ),
    [content, room, listen],
  );

  useLayoutEffect(() => {
    if (!focusNext.current) return;
    const next = stage.current?.querySelector<HTMLElement>("[data-card]");
    if (document.activeElement !== document.body || !next) return;
    focusNext.current = false;
    next.focus({ preventScroll: true });
  }, [placed, at, stage]);

  function tap(card: string, time: number | null) {
    if (!playing || carry.isBusy() || isSecondTap(`${String(at)} ${card}`, time)) return;
    void bring(card);
  }

  async function bring(card: string) {
    if (!item || isFull || !carry.begin()) return;
    setIsOver(false);
    setHeld(card);
    if (row.onPlates) await carry.fly(wayToBack(card));
    if (!isOpen()) return;
    if (card === cards[placed]) await stay(item.id);
    else await comeBack(item.id, card);
    if (isOpen()) carry.end();
  }

  async function stay(id: string) {
    focusNext.current = stage.current?.contains(document.activeElement) === true;
    setHeld(null);
    carry.put({ x: 0, y: 0 });
    setPlaced(placed + 1);
    if (placed + 1 < cards.length) {
      onStep(id, true);
      return;
    }
    missed.current = -1;
    if (at === items.length - 1) {
      onTry(id, true, calm ? undefined : wait(LAST_MS));
      return;
    }
    onTry(id, true);
    await carry.moment(RIPPLE_MS);
    if (!isOpen()) return;
    setWalk("goes");
    await carry.moment(GO_MS);
    if (!isOpen()) return;
    setAt(at + 1);
    setPlaced(0);
    setWalk(calm ? "stays" : "comes");
    await carry.moment(COME_MS);
    if (isOpen()) setWalk("stays");
  }

  async function comeBack(id: string, card: string) {
    if (missed.current === placed) onStep(id, false);
    else onTry(id, false);
    missed.current = placed;
    setNo(({ count }) => ({ count: count + 1, card }));
    await carry.moment(430);
    await carry.fly({ x: 0, y: 0 }, 300);
    if (!isOpen()) return;
    carry.put({ x: 0, y: 0 });
    setHeld(null);
  }

  /** From where a card lies to the next free place */
  function wayToBack(card: string): Point {
    const all = [...(stage.current?.querySelectorAll<HTMLElement>("[data-card]") ?? [])];
    const from = all.find((it) => it.dataset.card === card)?.getBoundingClientRect();
    const to = stage.current
      ?.querySelector(`[data-slot="${String(placed)}"]`)
      ?.getBoundingClientRect();
    if (!from || !to) return { x: 0, y: 0 };
    const middle = (box: DOMRect) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    const [a, b] = [middle(from), middle(to)];
    return { x: b.x - a.x + carry.x.get(), y: b.y - a.y + carry.y.get() };
  }

  /** Anywhere on the dinosaur is good enough: the plate goes to the bright place. */
  function isAtBack({ x, y }: Point) {
    const area = stage.current?.getBoundingClientRect();
    const box = stage.current?.querySelector("[data-back]")?.getBoundingClientRect();
    if (!area || !box) return false;
    const [left, top] = [box.left - area.left, box.top - area.top];
    return x > left - 20 && x < left + box.width + 20 && y > top - 60 && y < top + box.height;
  }

  async function putBack() {
    if (!carry.begin()) return;
    setIsOver(false);
    await carry.fly({ x: 0, y: 0 }, 300);
    if (!isOpen()) return;
    setHeld(null);
    carry.end();
  }

  const finished = phase === "finished";
  const bodyHigh = (row.dino.width * 150) / 400;
  // The same for every row, so the hills stay where they are.
  const most = Math.max(...content.items.map((it) => it.cards.length));
  const ground = Math.ceil(most / row.columns) * (row.card.height + GAP) + GAP;
  // When all are on its back, the words lie in the right order too, to be read once more.
  const shown = isFull ? cards : mixed;
  return (
    <>
      {item && (
        <Question
          text={item.ask}
          hint={PHRASES.whichPlate}
          say={[item.say ?? item.ask, ...mixed]}
          help={[PHRASES.whichPlate]}
          again={[item.say ?? item.ask]}
          all={content.items.map(({ ask, why }) => ({ text: ask, why }))}
        />
      )}
      <Stage ref={stage} ground={row.beside ? bodyHigh * 0.4 : room.block + 16}>
        <div
          className={`flex flex-1 ${row.beside ? "items-end justify-center gap-[12px] pb-[4px]" : "flex-col items-center justify-end"}`}
        >
          <OnItsBack
            key={item?.id}
            row={row}
            count={cards.length}
            placed={cards.slice(0, placed).map((text) => ({ text, coat: mixed.indexOf(text) }))}
            walk={walk}
            ripples={isFull}
            waits={playing}
            lit={isOver}
            no={row.onPlates ? 0 : no.count}
          />
          <div
            data-block
            className={`on-dark p-[8px] ${finished && !row.beside ? "min-h-6 flex-1" : ""}`}
            style={{ [finished ? "maxHeight" : "minHeight"]: ground }}
          >
            {!finished && walk !== "goes" && (
              <ul
                key={isFull ? "in order" : item?.id}
                aria-label="Plates"
                className="grid justify-center"
                style={{
                  rowGap: GAP,
                  columnGap: 4,
                  gridTemplateColumns: `repeat(${String(Math.min(row.columns, cards.length))}, auto)`,
                }}
              >
                {shown.map((card, i) => {
                  const place = cards.indexOf(card);
                  return (
                    <LoosePlate
                      key={card}
                      text={card}
                      row={row}
                      coat={mixed.indexOf(card)}
                      listen={listen}
                      place={place < placed ? place + 1 : null}
                      held={held === card}
                      lit={listen && voice.speaking === card}
                      no={no.card === card ? no.count : 0}
                      late={calm ? 0 : (at > 0 ? 0.5 : 0) + i * 0.09}
                      asleep={!playing}
                      carry={held === card ? carry : null}
                      scrolls={room.scrolls}
                      onTap={(time) => {
                        tap(card, time);
                      }}
                      onLift={() => playing && !carry.isBusy()}
                      onDrag={(finger, by, isFar) => {
                        carry.put(by);
                        setHeld(card);
                        setIsOver(isFar && isAtBack(finger));
                      }}
                      onLetGo={(finger) => {
                        if (finger && isAtBack(finger)) void bring(card);
                        else void putBack();
                      }}
                    />
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </Stage>
    </>
  );
}
