import { Hatchling } from "../../../../ui/art/Egg";
import { Nest } from "../../../../ui/art/Nest";

/** Where the run ends: its nest, with two little ones who were waiting. */
export const HomeNest = ({ scale }: { scale: number }) => (
  <span
    aria-hidden="true"
    className="animate-arrive pointer-events-none absolute bottom-1 left-1/2 z-10 block"
    style={{ width: 320 * scale, marginLeft: -160 * scale }}
  >
    <Nest wide>
      <span className="flex justify-between">
        {[1, -1].map((side) => (
          <svg
            key={side}
            viewBox="0 0 100 100"
            className="w-[32%] overflow-visible"
            style={{ scale: `${String(side)} 1` }}
          >
            <Hatchling />
          </svg>
        ))}
      </span>
    </Nest>
  </span>
);
