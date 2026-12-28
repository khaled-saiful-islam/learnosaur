import { Bloom } from "../../ui/art/Bloom";
import { useProgressHere } from "../progress/marks";
import { petalsOf } from "../progress/progress";
import { Line } from "./Line";
import { StemLine } from "./Stem";
import type { Topic } from "./syllabus";

/** It has to be the colour of the ground, because the lines pass behind the topic's name. */
const GROUND = { land: "bg-land", soil: "bg-soil" };

type PlantProps = {
  topic: Topic;
  /** Which flower it has */ kind: number;
  /** Where the page can bring someone */ place: string;
  ground: keyof typeof GROUND;
};

/**
 * One topic. Its stem runs down past everything there is to learn. On a phone the flower and the
 * name stay at the top meanwhile. What's around the words has a size in pixels, so larger text
 * keeps its room.
 */
export function Plant({ topic, kind, place, ground }: PlantProps) {
  const petals = petalsOf(topic.objectives, useProgressHere());
  return (
    <section id={place} aria-labelledby={`${place}-name`} className="scroll-mt-3 pb-12">
      <div
        className={`z-10 flex items-center gap-[14px] py-1.5 column:sticky column:top-0 ${GROUND[ground]}`}
      >
        <span className="relative flex w-[60px] shrink-0 items-center self-stretch">
          <span className="absolute inset-x-0 top-1/2 -bottom-1.5">
            <StemLine />
          </span>
          <span className="relative w-full">
            <Bloom kind={kind} petals={petals} />
          </span>
        </span>
        <h3
          id={`${place}-name`}
          tabIndex={-1}
          className="hyphenate font-display text-[min(1.625rem,7.4vw)] leading-tight text-yolk"
        >
          {topic.name}
        </h3>
      </div>
      <ul>
        {topic.objectives.map((objective, i) => (
          <Line
            key={objective.code}
            {...objective}
            kind={kind}
            bend={i % 2 ? -9 : 9}
            last={i === topic.objectives.length - 1}
          />
        ))}
      </ul>
    </section>
  );
}
