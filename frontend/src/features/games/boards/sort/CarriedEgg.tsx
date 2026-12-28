import { motion, type MotionValue } from "motion/react";
import { useRef, type PointerEvent } from "react";
import { GameEgg, type EggLook } from "../../../../ui/art/GameEgg";

type Point = { x: number; y: number };
/** A finger is never quite still. Less than this is a tap. */
const TAP_PX = 8;

/** Up to this many letters fit on the shell, and up to this many on a strip of paper around it. */
const ON_SHELL = 4;
const ON_STRIP = 16;

type CarriedEggProps = {
  egg: EggLook;
  text: string;
  scale: number;
  transform: MotionValue<string>;
  hidden: boolean;
  /** For a listening game: a tap says what's on it. */
  onHear?: () => void;
  /** False if it can't be moved just now. Points are from the stage's corner. */
  onLift: () => boolean;
  onDrag: (finger: Point) => void;
  onLetGo: (finger: Point | null) => void;
};

/** The egg in the dinosaur's mouth. It can be dragged, but a nest can always be tapped instead. */
export function CarriedEgg(props: CarriedEggProps) {
  const { egg, text, scale, transform, hidden, onHear, onLift, onDrag, onLetGo } = props;
  const drag = useRef<{ from: Point; moved: boolean } | null>(null);
  const wasDragged = useRef(false);

  const pointOf = ({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>): Point => {
    const stage = currentTarget.closest("[data-stage]")?.getBoundingClientRect();
    return { x: clientX - (stage?.left ?? 0), y: clientY - (stage?.top ?? 0) };
  };
  const down = (event: PointerEvent<HTMLElement>) => {
    wasDragged.current = false;
    if (event.button !== 0 || !onLift()) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { from: pointOf(event), moved: false };
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current;
    if (!now) return;
    const at = pointOf(event);
    const moved = now.moved || Math.hypot(at.x - now.from.x, at.y - now.from.y) > TAP_PX;
    drag.current = { ...now, moved };
    if (moved) onDrag(at);
  };
  const up = (event: PointerEvent<HTMLElement>) => {
    const moved = drag.current?.moved === true;
    drag.current = null;
    wasDragged.current = moved;
    if (moved) onLetGo(event.type === "pointerup" ? pointOf(event) : null);
  };

  const parts = {
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: up,
    // The edge around it is for small fingers.
    className:
      "mx-[-24px] mt-[-24px] block w-[calc(100%+48px)] cursor-grab touch-none px-[24px] pt-[24px] select-none active:cursor-grabbing",
  };
  const drawing = <GameEgg {...egg} label={text.length <= ON_SHELL ? text : undefined} />;
  return (
    <motion.div
      className="absolute top-0 left-0"
      style={{
        transform,
        width: 100 * scale,
        marginLeft: -50 * scale,
        transformOrigin: "50% 0",
        visibility: hidden ? "hidden" : "visible",
      }}
    >
      <div key={text} className="relative animate-rock">
        {onHear ? (
          <button
            type="button"
            aria-label="Hear the egg"
            onClick={() => {
              if (!wasDragged.current) onHear();
            }}
            {...parts}
          >
            {drawing}
          </button>
        ) : (
          <div {...parts}>{drawing}</div>
        )}
        {text.length > ON_SHELL && text.length <= ON_STRIP && (
          <span
            aria-hidden="true"
            className="cut pointer-events-none absolute top-[46%] left-1/2 -translate-x-1/2 border-y-2 border-verm bg-shell px-3 py-1 font-display text-[20px] leading-tight whitespace-nowrap text-ink"
          >
            {text}
          </span>
        )}
      </div>
    </motion.div>
  );
}
