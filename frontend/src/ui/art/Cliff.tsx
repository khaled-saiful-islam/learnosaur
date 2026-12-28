import { useId } from "react";
import { C, Dot, Leaf, range } from "./paint";

/** Cut by hand, so its sides aren't straight. In percent, because it has any size. */
const EDGE =
  "polygon(2% 0, 98% 0, 99.4% 17%, 97.8% 38%, 99.6% 61%, 98.6% 82%, 100% 100%, 0 100%, 1.4% 80%, 0.3% 57%, 2.2% 36%, 0.8% 16%)";

const Layers = ({ id }: { id: string }) => (
  <pattern id={id} width="150" height="176" patternUnits="userSpaceOnUse">
    <path
      d="M0 22C38 8 74 34 112 22C128 17 140 17 150 22V52C116 62 86 40 50 54C30 62 14 60 0 52Z"
      fill={C.plum}
      opacity=".24"
    />
    {range(10).map((i) => (
      <Dot key={i} x={7.5 + i * 15} y={78 + (i % 2) * 3} r={2.4} c={C.rose} />
    ))}
    <path
      d={`M0 116${"l12.5 -13l12.5 13".repeat(6)}`}
      fill="none"
      stroke={C.rose}
      strokeWidth="3"
      opacity=".75"
    />
    {range(5).map((i) => (
      <Leaf key={i} x={15 + i * 30} y={156} size={0.6} c={C.verm} />
    ))}
  </pattern>
);

const Grass = ({ id }: { id: string }) => (
  <pattern id={id} width="34" height="44" patternUnits="userSpaceOnUse">
    <path d="M0 0H34V16C34 42 0 42 0 16Z" fill={C.hill} />
    <Leaf x={17} y={27} size={0.6} c={C.mint} />
  </pattern>
);

type PartProps = { edge: string; className?: string };
const Part = ({ edge, className = "inset-0" }: PartProps) => {
  const id = useId();
  return (
    <span className={`absolute block ${className}`}>
      <span className="absolute inset-0 block bg-wine" style={{ clipPath: edge }}>
        <svg className="block size-full">
          <defs>
            <Layers id={`${id}rock`} />
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}rock)`} />
        </svg>
        <span className="absolute inset-y-0 right-0 block w-[7%] bg-plum opacity-30" />
      </span>
      <svg className="absolute inset-x-[1%] -top-2 block h-11 w-[98%] overflow-hidden rounded-t-[14px]">
        <defs>
          <Grass id={`${id}grass`} />
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}grass)`} />
      </svg>
    </span>
  );
};

/** Ferns that grow on a ledge */
const Fern = ({ c, className }: { c: string; className: string }) => (
  <svg viewBox="-40 -60 80 60" className={`absolute block w-20 overflow-visible ${className}`}>
    {[-64, -34, 0, 34, 64].map((turn) => (
      <Leaf key={turn} x={0} y={2} turn={turn} size={turn ? 1.5 : 1.8} c={c} />
    ))}
    <Dot x={-17} y={-46} r={4} c={C.yolk} />
    <Dot x={18} y={-44} r={4} c={C.yolk} />
  </svg>
);

/**
 * A wall of rock in painted layers, with grass on top. It fills the space it's given, and on a wide
 * screen it has a lower ledge on each side.
 */
export const Cliff = () => (
  <span aria-hidden="true" className="absolute inset-0 -z-10 block">
    <span className="max-md:hidden">
      <Fern c={C.ink} className="right-[calc(100%+4vw)] bottom-[calc(44%+4px)]" />
      <Part
        edge={EDGE}
        className="right-[calc(100%-26px)] bottom-0 h-[44%] w-[clamp(60px,14vw,230px)]"
      />
      <Fern c={C.wine} className="bottom-[calc(27%+4px)] left-[calc(100%+5vw)]" />
      <Part
        edge={EDGE}
        className="bottom-0 left-[calc(100%-26px)] h-[27%] w-[clamp(60px,16vw,270px)]"
      />
    </span>
    <Part edge={EDGE} />
  </span>
);
