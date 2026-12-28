import { BigStego } from "../../../../ui/art/BigStego";
import { NoPlate, Plate } from "../../../../ui/art/Plate";
import { slotsOn, type Row } from "./row";

/** Coming with an empty back, standing still, or going away with a full one */
export type Walk = "comes" | "stays" | "goes";
const WALKS: Record<Walk, string> = {
  comes: "animate-walk-on",
  stays: "",
  goes: "animate-walk-off",
};

type OnItsBackProps = {
  row: Row;
  /** How many plates belong there */
  count: number;
  /** The words that are there already, and the colour of each plate */
  placed: { text: string; coat: number }[];
  walk: Walk;
  /** All of them are there: they move like a wave. */
  ripples: boolean;
  /** The place that waits for a plate is bright. Before the start, none is. */
  waits: boolean;
  /** A plate is held over it. */
  lit: boolean;
  /** A numbered plate didn't belong. Another number each time. */
  no: number;
};

/** The big stegosaurus, with a place for each plate, from its tail to its neck. */
export function OnItsBack(props: OnItsBackProps) {
  const { row, count, placed, walk, ripples, waits, lit, no } = props;
  const { dino, plate, onPlates, font } = row;
  const body = (dino.width * 150) / 400;
  return (
    <div
      data-back
      className={`relative shrink-0 ${WALKS[walk]}`}
      style={{ width: dino.width, height: dino.height }}
    >
      <ol aria-label="On its back">
        {slotsOn(count).map(({ x, y, turn }, i) => {
          const it = placed[i];
          const isNext = waits && i === placed.length;
          return (
            <li
              key={i}
              aria-hidden={it ? undefined : "true"}
              data-slot={i}
              className="absolute"
              style={{
                width: plate.width,
                height: plate.height,
                left: x * dino.width - plate.width / 2,
                bottom: (1 - y) * body,
                rotate: `${String(turn)}deg`,
                transformOrigin: "50% 100%",
              }}
            >
              {it ? (
                <span
                  className={`block size-full ${ripples ? "animate-ripple" : "animate-bump"}`}
                  style={{
                    animationDelay: `${String(ripples ? 0.25 + i * 0.11 : 0)}s`,
                    animationIterationCount: ripples ? 2 : 1,
                  }}
                >
                  <Plate coat={it.coat}>
                    {onPlates ? (
                      <span
                        className="block text-center font-display"
                        style={{ fontSize: `${String(font)}rem`, lineHeight: 1.08 }}
                      >
                        {it.text}
                      </span>
                    ) : (
                      <>
                        <span data-words className="sr-only">
                          {it.text}
                        </span>
                        <span
                          aria-hidden="true"
                          className="block font-display leading-none"
                          style={{ fontSize: Math.max(20, plate.width * 0.46) }}
                        >
                          {i + 1}
                        </span>
                      </>
                    )}
                  </Plate>
                </span>
              ) : (
                <span
                  key={isNext ? no : 0}
                  className={`block size-full transition-[scale] duration-200 ${isNext && lit ? "scale-110" : ""} ${isNext && no > 0 ? "animate-no" : ""}`}
                >
                  <NoPlate isNext={isNext} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: body }}>
        <div
          className={`size-full ${ripples ? "animate-bump" : ""}`}
          style={{ animationDelay: "0.3s" }}
        >
          <BigStego isHappy={ripples} walks={walk !== "stays"} />
        </div>
      </div>
    </div>
  );
}
