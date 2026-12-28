import { motion, type MotionValue } from "motion/react";
import type { MouseEvent } from "react";
import { NoPlate, Plate } from "../../../../ui/art/Plate";
import { Hear } from "../../Hear";
import { useDrag, type Point } from "../useDrag";
import { tapTime } from "../useSecondTap";
import type { Row } from "./row";

type LoosePlateProps = {
  text: string;
  row: Row;
  coat: number;
  listen: boolean;
  /** Its place on the back, from 1, once it's there. Its own place on the ground stays free. */
  place: number | null;
  held: boolean;
  lit: boolean;
  /** It didn't belong there. Another number each time, so it's shown each time. */
  no: number;
  late: number;
  asleep: boolean;
  carry: { x: MotionValue<number>; y: MotionValue<number> } | null;
  /** The page is too long for the screen, so a finger scrolls it, and plates are tapped. */
  scrolls: boolean;
  /** When: see `useSecondTap` */
  onTap: (at: number | null) => void;
  onLift: () => boolean;
  onDrag: (finger: Point, by: Point, isFar: boolean) => void;
  onLetGo: (finger: Point | null) => void;
};

/** A plate on the ground: tap it, or drag it to the back. Long words lie on a strip of paper. */
export function LoosePlate(props: LoosePlateProps) {
  const { text, row, coat, listen, place, held, lit, no, late, asleep, carry, scrolls } = props;
  const { onTap, onLift, onDrag, onLetGo } = props;
  const { handlers, wasDragged } = useDrag({ onLift, onDrag, onLetGo });
  const { onPlates, card, plate, font } = row;
  const words = (
    <span
      className={`block text-center ${font < 1.25 || text.length > 24 ? "font-bold" : "font-display"}`}
      style={{ fontSize: `${String(font)}rem`, lineHeight: 1.1 }}
    >
      {text}
    </span>
  );
  const hear = listen && (
    <Hear
      name={`Hear "${text}"`}
      texts={[text]}
      className={`shrink-0 bg-shell/90! ${onPlates ? "" : "self-center"}`}
    />
  );
  const button = `relative select-none ${scrolls ? "" : "touch-none"} ${held ? "z-30" : ""}`;
  const events = {
    type: "button" as const,
    "data-card": text,
    "aria-disabled": asleep,
    ...handlers,
    onClick: (tap: MouseEvent) => {
      if (!wasDragged(tap)) onTap(tapTime(tap));
    },
  };
  const inner = `${no > 0 ? "animate-no" : ""} ${held || lit ? "half-lit" : ""}`;

  if (onPlates)
    return (
      <li
        className="flex flex-col items-center gap-[4px]"
        style={{ width: card.width, minHeight: card.height }}
      >
        {place === null ? (
          <motion.button
            {...events}
            className={`${button} flex w-full justify-center`}
            style={{ height: card.height - row.speaker, ...(carry ?? {}) }}
          >
            <span
              key={no}
              className={`block ${inner}`}
              style={{ width: plate.width, height: plate.height }}
            >
              <span
                className="block size-full animate-pop"
                style={{ animationDelay: `${String(late)}s` }}
              >
                <Plate coat={coat}>{words}</Plate>
              </span>
            </span>
          </motion.button>
        ) : (
          <span
            aria-hidden="true"
            className="block opacity-25"
            style={{ width: plate.width, height: plate.height }}
          >
            <NoPlate isNext={false} />
          </span>
        )}
        {place === null && hear}
      </li>
    );

  const paper = `cut flex size-full items-center gap-[8px] px-[12px] py-[8px] ${row.stacked ? "flex-col justify-center" : ""}`;
  const small = (
    <span className="block h-[36px] w-[30px] shrink-0">
      <Plate coat={coat}>
        {place !== null && <span className="font-display text-[20px] leading-none">{place}</span>}
      </Plate>
    </span>
  );
  return (
    <li
      className="flex items-stretch gap-[4px]"
      style={{ width: card.width, minHeight: card.height }}
    >
      {place === null ? (
        <>
          {hear}
          <motion.button {...events} className={`${button} flex grow`} style={carry ?? {}}>
            <span key={no} className={`flex size-full ${inner}`}>
              <span
                className={`${paper} animate-pop bg-shell text-ink`}
                style={{ animationDelay: `${String(late)}s` }}
              >
                {small}
                <span className="grow">{words}</span>
              </span>
            </span>
          </motion.button>
        </>
      ) : (
        <span aria-hidden="true" className={`${paper} bg-hill text-shell`}>
          {small}
          <span className="grow">{words}</span>
        </span>
      )}
    </li>
  );
}
