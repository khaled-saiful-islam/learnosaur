import type { ReactNode } from "react";
import { Fossil } from "../../ui/art/Fossils";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { bringTo } from "./bringTo";
import { heightOf, inTwoColumns } from "./columns";
import { Plant } from "./Plant";
import { MEADOW, placeOf } from "./places";
import type { Area } from "./syllabus";
import { useIsWide } from "./useIsWide";

/** The layers of ground take turns, from the first area down. */
export const groundOf = (layer: number) => (layer % 2 ? "soil" : "land");

type AreaOfLandProps = {
  area: Area;
  /** How deep it lies. Each layer has its own fossil. */ layer: number;
  /** Which flower the first topic has */ first: number;
  /** What to know before reading the lines */ note?: ReactNode;
};

/** One area of the subject, on its own layer of ground, with a plant for each topic. */
export function AreaOfLand({ area, layer, first, note }: AreaOfLandProps) {
  const isWide = useIsWide();
  const ground = groundOf(layer);
  const plants = area.topics.map((topic, i) => ({ topic, kind: first + i }));
  const columns = isWide ? inTwoColumns(plants, ({ topic }) => heightOf(topic)) : [plants];
  return (
    <Land ground={ground} className="pt-3 pb-[clamp(72px,9vw,120px)]">
      <div className="flex items-end justify-between gap-5">
        <h2 className="hyphenate text-[min(clamp(2rem,4.4vw,3.25rem),10vw)]">{area.name}</h2>
        <span className="w-[clamp(64px,9vw,124px)] shrink-0">
          <Fossil kind={layer} state="stone" />
        </span>
      </div>
      {note}
      <div className="mt-6 grid gap-x-16 lg:grid-cols-2">
        {columns.map((column, i) => (
          <div key={i} className="min-w-0">
            {column.map(({ topic, kind }) => (
              <Plant
                key={topic.name}
                topic={topic}
                kind={kind}
                place={placeOf(kind)}
                ground={ground}
              />
            ))}
          </div>
        ))}
      </div>
      <Button
        onClick={() => {
          bringTo(MEADOW);
        }}
      >
        All topics
      </Button>
    </Land>
  );
}
