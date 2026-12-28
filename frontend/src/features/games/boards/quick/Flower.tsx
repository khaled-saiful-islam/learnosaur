import { C, Leaf, range } from "../../../../ui/art/paint";
import { Hear } from "../../Hear";
import { FLOWERS, mayBreak, petalsAround, WORDS, type WordSize } from "./place";

/** open: to choose. right: it was the one. resting: it was tried, and it wasn't. */
export type FlowerState = "open" | "right" | "resting";

/** A meadow has all sorts. Their colour goes by place, so it says nothing about the answer. */
const PETALS = [
  [C.verm, C.rose, C.pink],
  [C.lilac, C.lilac, C.plum],
  [C.pink, C.rose, C.verm],
  [C.mint, C.shell, C.hill],
] as const;
const LOOKS = {
  open: { paper: "bg-shell border-rose", move: "animate-bloom" },
  right: { paper: "bg-yolk border-verm", move: "animate-bump" },
  resting: { paper: "bg-far border-mark", move: "animate-dip" },
};
const coloursOf = (state: FlowerState, i: number) => {
  if (state === "right") return [C.yolk, C.sun, C.verm] as const;
  if (state === "resting") return [C.mark, C.mark, C.far] as const;
  return PETALS[i % PETALS.length] ?? PETALS[0];
};

const ROUND = 30;
const PETAL = "M0 6C10 6 15 -6 11 -13C8 -19 -8 -19 -11 -13C-15 -6 -10 6 0 6Z";
const BURST = [C.yolk, C.shell, C.verm];

/** A few petals fly up when the dinosaur lands on the right one. */
const Burst = ({ width, height }: { width: number; height: number }) => (
  <g
    transform={`translate(${String(width / 2)} ${String(height / 2)})`}
    className="motion-reduce:hidden"
  >
    {range(12).map((i) => (
      <g key={i} className="animate-burst" style={{ ["--turn" as string]: `${String(i * 30)}deg` }}>
        <Leaf x={0} y={-24} size={0.9} c={BURST[i % 3] ?? C.yolk} />
      </g>
    ))}
  </g>
);

type HeadProps = {
  i: number;
  state: FlowerState;
  /** Measured, because the petals stand around the words */
  width: number;
  height: number;
};
/** The petals around a piece of paper. The page Change a question has them too. */
export const Head = ({ i, state, width, height }: HeadProps) => {
  const [outer, shade, inner] = coloursOf(state, i);
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      {petalsAround(width, height, ROUND, 22).map(({ x, y, turn }, n) => (
        <g key={n} transform={`translate(${String(x)} ${String(y)}) rotate(${String(turn)})`}>
          <path d={PETAL} fill={n % 2 ? shade : outer} />
          <Leaf x={0} y={2} size={0.5} c={inner} />
        </g>
      ))}
      {state === "right" && <Burst width={width} height={height} />}
    </svg>
  );
};

type FlowerProps = HeadProps & {
  text: string;
  size: WordSize;
  listen: boolean;
  /** It's being said. */
  lit: boolean;
  asleep: boolean;
  onChoose: () => void;
};

/** How high each flower stands above the lowest, where there's room for it */
const HIGHER = ["lg:pb-4", "lg:pb-20", "lg:pb-9", "lg:pb-24"];

/** A big flower with something to choose on it. In listening games a button under it reads it. */
export function Flower(props: FlowerProps) {
  const { i, state, width, height, text, size, listen, lit, asleep, onChoose } = props;
  const { paper, move } = LOOKS[state];
  return (
    <li
      className={`grid content-end justify-items-center gap-4 sideways:pb-0 ${HIGHER[i % 4] ?? ""}`}
    >
      <button
        type="button"
        data-flower={i}
        aria-label={text}
        aria-disabled={asleep || state === "resting"}
        onClick={onChoose}
        className={`relative grid min-h-18 text-ink transition-[scale] duration-150 focus-visible:outline-offset-[16px] focus-visible:outline-yolk active:scale-95 ${lit ? "scale-108" : ""}`}
        style={{
          minWidth: FLOWERS.least,
          maxWidth: `calc(100% - ${String(FLOWERS.petals)}px)`,
        }}
      >
        <span
          key={state}
          className={`relative grid ${move}`}
          style={state === "open" ? { animationDelay: `${String(i * 0.06)}s` } : undefined}
        >
          <Head i={i} state={state} width={width} height={height} />
          <span
            className={`relative grid place-content-center border-dotted ${paper} ${size === "small" ? "font-bold" : "font-display"}`}
            style={{
              borderRadius: ROUND,
              borderWidth: FLOWERS.edge,
              padding: `${String(WORDS[size].above)}px ${String(WORDS[size].across)}px`,
              fontSize: `${String(WORDS[size].rem)}rem`,
              lineHeight: size === "small" ? 1.3 : 1.1,
            }}
          >
            <span className={`text-balance ${mayBreak(text) ? "" : "wrap-normal"}`}>{text}</span>
          </span>
        </span>
      </button>
      {listen && <Hear name={`Hear "${text}"`} texts={[text]} className="bg-shell!" />}
    </li>
  );
}
