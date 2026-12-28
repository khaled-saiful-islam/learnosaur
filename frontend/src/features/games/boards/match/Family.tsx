import { Baby } from "../../../../ui/art/Baby";
import { Bronto } from "../../../../ui/art/dinosaurs/Bronto";
import type { familyOf, Spot } from "./hill";

/** One that has hatched, and how far from its place on the hill that was */
export type Born = { id: string; from: { x: number; y: number } | null };

const at = ({ left, bottom, size }: Spot) => ({ left, bottom, width: size, height: size });

type FamilyProps = { places: ReturnType<typeof familyOf>; born: Born[]; party: boolean };

/** They wait on the hill. Each baby hops there from its shell. At the finish they all come down. */
export const Family = ({ places, born, party }: FamilyProps) => (
  <div aria-hidden="true" data-family className="pointer-events-none absolute inset-0 z-10">
    <div className="absolute transition-all duration-700" style={at(places.parent)}>
      <div key={born.length} className={`size-full ${born.length > 0 ? "animate-greet" : ""}`}>
        <Bronto />
      </div>
    </div>
    {born.map(({ id, from }, i) => {
      const place = places.babies[i];
      if (!place) return null;
      return (
        <div
          key={id}
          data-testid="baby"
          className="absolute transition-all duration-700"
          style={{ ...at(place), zIndex: party ? i : i % 2 ? 0 : 1 }}
        >
          <div
            className={`size-full ${from ? "animate-hop-home" : ""}`}
            style={{
              ["--x" as string]: `${String(from?.x ?? 0)}px`,
              ["--y" as string]: `${String(from?.y ?? 0)}px`,
            }}
          >
            <div
              className={`size-full ${party ? "animate-bump" : ""}`}
              style={{ animationDelay: `${String(0.5 + (i % 8) * 0.12)}s` }}
            >
              <div className={`size-full ${place.isTurned ? "-scale-x-100" : ""}`}>
                <Baby coat={i} />
              </div>
            </div>
          </div>
        </div>
      );
    })}
  </div>
);
