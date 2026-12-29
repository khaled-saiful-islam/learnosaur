import { useId, type ReactNode } from "react";
import { C, Leaf, range } from "./paint";

const BOWL = "M8 26C12 70 58 90 120 90C182 90 228 70 232 26C196 48 44 48 8 26Z";
const LEAVES = [
  [14, 30, -58],
  [30, 37, -34],
  [226, 30, 58],
  [210, 37, 34],
  [8, 27, -82],
  [232, 27, 82],
] as const;

type WeaveProps = { y: number; c: string; shift?: number };
const Weave = ({ y, c, shift = 0 }: WeaveProps) =>
  range(15).map((i) => {
    const x = 4 + shift + i * 16;
    const sag = y - 15 * ((x - 120) / 120) ** 2;
    return (
      <path
        key={i}
        transform={`translate(${String(x)} ${String(sag)})`}
        d="M0 0q8 -9 16 0q-8 9 -16 0Z"
        fill={c}
      />
    );
  });

type NestProps = {
  children: ReactNode;
  /** For a dinosaur. An egg needs less room. */ wide?: boolean;
  /** Up to four, in front of whoever sits there */ eggs?: ReactNode;
};

/** A woven nest. Whatever is inside sits between its back and its front. */
export function Nest({ children, wide = false, eggs }: NestProps) {
  const id = useId();
  return (
    <span className="relative block w-full">
      <svg viewBox="0 0 240 92" aria-hidden="true" className="absolute inset-x-0 bottom-0 w-full">
        <ellipse cx="120" cy="28" rx="110" ry="21" fill={C.plum} />
      </svg>
      <span className={`relative mx-auto block pb-[18%] ${wide ? "w-[78%]" : "w-[46%]"}`}>
        {children}
      </span>
      {eggs && (
        <span className="absolute inset-x-0 bottom-0 aspect-[240/92]">
          <span className="absolute inset-x-[14%] bottom-[42%] flex items-end justify-center *:-mx-[1.5%] *:w-[27%] odd:*:-rotate-6 even:*:-translate-y-1 even:*:rotate-6">
            {eggs}
          </span>
        </span>
      )}
      <svg
        viewBox="0 0 240 92"
        aria-hidden="true"
        data-testid="nest-front"
        // The eggs behind it can be picked up, also where it covers them.
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full overflow-visible"
      >
        <defs>
          <clipPath id={id}>
            <path d={BOWL} />
          </clipPath>
        </defs>
        {LEAVES.map(([x, y, turn]) => (
          <Leaf key={x} x={x} y={y} turn={turn} size={0.62} c={C.yolk} />
        ))}
        <path d={BOWL} fill={C.wine} />
        <g clipPath={`url(#${id})`}>
          <Weave y={54} c={C.yolk} />
          <Weave y={66} c={C.verm} shift={8} />
          <Weave y={78} c={C.pink} />
          <Weave y={90} c={C.yolk} shift={8} />
        </g>
      </svg>
    </span>
  );
}
