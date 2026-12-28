import { range } from "./paint";

type StarProps = {
  on: boolean;
  /** It opens after this many others. Without it, it's open already. */ i?: number | undefined;
};

export const Star = ({ on, i }: StarProps) => (
  <svg
    viewBox="0 0 40 40"
    aria-hidden="true"
    className={`w-full overflow-visible ${on ? "fill-yolk" : "fill-shell/28"} ${on && i !== undefined ? "animate-star" : ""}`}
    style={i === undefined ? undefined : { animationDelay: `${String(0.35 + i * 0.35)}s` }}
  >
    {range(5).map((petal) => (
      <path
        key={petal}
        transform={`rotate(${String(petal * 72)} 20 21)`}
        d="M20 23C12 16 14 8 20 1C26 8 28 16 20 23Z"
      />
    ))}
  </svg>
);

type StarsProps = {
  count: number;
  /** They were earned before, so they don't open one after another. */ still?: boolean;
};

/** Three stars with five petals each. The ones that were earned open one after another. */
export const Stars = ({ count, still = false }: StarsProps) => (
  <span
    role="img"
    aria-label={`${String(count)} of 3 stars`}
    className="mx-auto grid w-full max-w-[240px] grid-cols-3 gap-1"
  >
    {range(3).map((i) => (
      <Star key={i} on={i < count} i={still ? undefined : i} />
    ))}
  </span>
);
