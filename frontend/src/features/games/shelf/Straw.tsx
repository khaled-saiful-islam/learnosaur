import { useId } from "react";
import { C, Leaf, range } from "../../../ui/art/paint";

const STITCH = "q8 -8 16 0q-8 8 -16 0Z";
const End = ({ turn }: { turn: 1 | -1 }) => (
  <>
    {[48, 78, 108].map((lean) => (
      <Leaf key={lean} x={0} y={12} turn={lean * turn} size={0.62} c={C.yolk} />
    ))}
  </>
);

/** What the eggs stand on: a strip of woven straw, like the nests. It's as long as the shelf. */
export function Straw() {
  const id = useId();
  return (
    <svg width="100%" height="24" aria-hidden="true" className="block overflow-visible">
      <defs>
        <pattern id={id} width="32" height="24" patternUnits="userSpaceOnUse">
          {range(3).map((i) => (
            <path key={i} d={`M${String(i * 16 - 8)} 8${STITCH}`} fill={C.yolk} />
          ))}
          {range(2).map((i) => (
            <path key={i} d={`M${String(i * 16)} 17${STITCH}`} fill={i % 2 ? C.pink : C.verm} />
          ))}
        </pattern>
      </defs>
      <End turn={-1} />
      <svg x="100%" className="overflow-visible">
        <End turn={1} />
      </svg>
      <rect y="1" width="100%" height="23" rx="11" fill={C.wine} />
      <rect y="1" width="100%" height="23" rx="11" fill={`url(#${id})`} />
    </svg>
  );
}
