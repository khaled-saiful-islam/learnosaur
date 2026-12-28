import { GameEgg, type EggLook } from "../../../../ui/art/GameEgg";
import { Nest } from "../../../../ui/art/Nest";
import { C, Leaf, range } from "../../../../ui/art/paint";
import { Hear } from "../../Hear";
import { LABEL_SIZES, pileOf, ROOM, type LabelSize } from "./place";
import { tapTime } from "../useSecondTap";

const PETALS = [C.yolk, C.shell, C.verm];

/** A few petals fly up when an egg comes home. */
const Burst = () => (
  <svg
    viewBox="0 0 100 100"
    aria-hidden="true"
    className="absolute bottom-[30%] left-1/2 w-[100px] -translate-x-1/2 overflow-visible motion-reduce:hidden"
  >
    <g transform="translate(50 60)">
      {range(10).map((i) => (
        <g
          key={i}
          className="animate-burst"
          style={{ ["--turn" as string]: `${String(i * 36)}deg` }}
        >
          <Leaf x={0} y={0} size={0.75} c={PETALS[i % 3] ?? C.yolk} />
        </g>
      ))}
    </g>
  </svg>
);

/** The whole egg stays until its own moment, so the nest is never empty. */
const Hatching = ({ egg, late }: { egg: EggLook; late: number }) => {
  const style = { animationDelay: `${String(late)}s` };
  return (
    <>
      <span className="absolute inset-0 animate-gone motion-reduce:hidden" style={style}>
        <GameEgg {...egg} />
      </span>
      <span className="block animate-pop" style={style}>
        <GameEgg {...egg} state="hatched" />
      </span>
    </>
  );
};

type PileProps = { count: number; egg: EggLook; hatched: boolean };

/** All of them have hatched after this long, however many there are. */
const HATCH_S = 1.6;
const percent = (part: number) => `${String(part * 100)}%`;

/** The eggs that are home. In the finish they hatch, one after another. */
const Pile = ({ count, egg, hatched }: PileProps) => {
  const { size, spots } = pileOf(count);
  return (
    <span className="relative isolate block aspect-[10/4] w-full">
      {spots.map(({ x, up, row }, i) => (
        <span
          key={i}
          className="absolute transition-[left,width,bottom] duration-300"
          style={{
            width: percent(size),
            left: percent(x - size / 2),
            // Of the height, which is 0.4 of the width
            bottom: percent(up / 0.4),
            zIndex: 5 - row,
            rotate: `${String(i % 2 ? 6 : -7)}deg`,
          }}
        >
          {hatched ? (
            <Hatching egg={egg} late={0.2 + i * Math.min(0.12, HATCH_S / count)} />
          ) : (
            <GameEgg {...egg} />
          )}
        </span>
      ))}
    </span>
  );
};

type SortNestProps = {
  id: string;
  label: string;
  size: LabelSize;
  /** Its name stands beside it instead of under it, so more of them fit on a phone. */
  beside: boolean;
  egg: EggLook;
  eggs: number;
  listen: boolean;
  hatched: boolean;
  /** An egg hangs above it, or its name is being said. */
  lit: boolean;
  /** The last thing that happened to it. `at` is new each time, so it's shown each time. */
  news: { at: number; isRight: boolean } | null;
  asleep: boolean;
  /** When: see `useSecondTap` */
  onChoose: (at: number | null) => void;
  onThink: (about: boolean) => void;
};

/**
 * A nest, and its name. In listening games the name is a button of its own that reads itself, so a
 * child can find out what a nest is for without dropping an egg in it.
 */
export function SortNest(props: SortNestProps) {
  const { id, label, size, beside, egg, eggs, listen, hatched, lit, news, asleep } = props;
  const { onChoose, onThink } = props;
  const text = {
    fontSize: `${String(LABEL_SIZES[size])}rem`,
    lineHeight: size === "small" ? 1.3 : 1.1,
  };
  const row = beside ? "grid-cols-[3fr_5fr] items-center" : "";
  const gap = { columnGap: beside ? ROOM.beside : undefined };
  const type = size === "small" ? "font-bold" : "font-display";
  const nest = (
    <span
      key={news?.at}
      data-bowl={id}
      className={`relative mx-auto block w-full max-w-[230px] sideways:max-w-[150px] transition-[scale] duration-200 ${lit ? "scale-106" : ""}`}
    >
      <span className={`block ${news ? (news.isRight ? "animate-bump" : "animate-no") : ""}`}>
        <Nest wide>
          <Pile count={eggs} egg={egg} hatched={hatched} />
        </Nest>
      </span>
      {news?.isRight && <Burst />}
    </span>
  );
  return (
    <li className={`grid content-start gap-1 ${listen ? row : ""}`} style={gap}>
      <button
        type="button"
        aria-label={label}
        aria-disabled={asleep}
        onClick={(tap) => {
          onChoose(tapTime(tap));
        }}
        onPointerEnter={({ pointerType }) => {
          if (pointerType === "mouse") onThink(true);
        }}
        onPointerLeave={() => {
          onThink(false);
        }}
        onFocus={({ currentTarget }) => {
          if (currentTarget.matches(":focus-visible")) onThink(true);
        }}
        onBlur={() => {
          onThink(false);
        }}
        className={`grid min-h-16 content-end gap-1 pt-4 text-shell ${listen ? "" : row}`}
        style={gap}
      >
        {nest}
        {!listen && (
          <span
            data-sign
            className={`pb-1 text-balance ${beside ? "text-left" : "text-center"} ${type}`}
            style={{ ...text, paddingInline: ROOM.name }}
          >
            {label}
          </span>
        )}
      </button>
      {listen && (
        <div data-sign className={`grid text-center ${type}`} style={text}>
          <Hear name={`Hear "${label}"`} texts={[label]} className="bg-shell! px-[8px]">
            {label}
          </Hear>
        </div>
      )}
    </li>
  );
}
