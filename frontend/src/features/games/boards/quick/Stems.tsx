import { C, Leaf } from "../../../../ui/art/paint";
import { stemPath, type Place } from "./place";

/** What the flowers grow on. They stand behind everything, whatever size the flowers are. */
export const Stems = ({ place }: { place: Place }) => {
  const soil = place.height - place.ground + 14;
  return (
    <svg aria-hidden="true" className="absolute inset-0 -z-10 size-full overflow-visible">
      {place.pads.map((pad, i) => (
        <g key={i}>
          <path
            d={stemPath(pad, soil, i)}
            fill="none"
            stroke={C.mark}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <Leaf x={pad.x} y={soil - 18} turn={-58} size={1.2} c={C.mark} />
          <Leaf x={pad.x} y={soil - 12} turn={56} size={1} c={C.mark} />
        </g>
      ))}
    </svg>
  );
};
