import { Bloom } from "../../ui/art/Bloom";
import { C, Leaf, Stroke } from "../../ui/art/paint";
import type { Objective, Topic } from "./syllabus";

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
export const Plant = ({ topic, kind, place, ground }: PlantProps) => (
  <section id={place} aria-labelledby={`${place}-name`} className="scroll-mt-3 pb-12">
    <div
      className={`z-10 flex items-center gap-[14px] py-1.5 column:sticky column:top-0 ${GROUND[ground]}`}
    >
      <span className="relative flex w-[60px] shrink-0 items-center self-stretch">
        <span className="absolute inset-x-0 top-1/2 -bottom-1.5">
          <StemLine />
        </span>
        <span className="relative w-full">
          <Bloom kind={kind} petals={topic.objectives.length} />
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
          bend={i % 2 ? -9 : 9}
          last={i === topic.objectives.length - 1}
        />
      ))}
    </ul>
  </section>
);

type LineProps = Objective & { bend: number; last: boolean };

/** The top margin counts only when something brings the line into view: the name mustn't hide it. */
const Line = ({ code, words, practice, bend, last }: LineProps) => {
  const together = practice === "together";
  return (
    <li className="relative scroll-mt-32 pt-2.5 pb-1.5 pl-[74px]">
      <Stem together={together} bend={bend} last={last} />
      <span className="hyphenate">{words}</span>{" "}
      <span className="text-[0.9375rem] whitespace-nowrap text-far">{code}</span>
      {together && <span className="block font-bold text-yolk">Do this one together</span>}
    </li>
  );
};

/** It bends a little, this way and that. It's stretched to be as long as the words beside it. */
const StemLine = ({ bend = 0 }: { bend?: number }) => (
  <svg
    viewBox="0 0 60 100"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="absolute size-full"
  >
    <path
      d={`M30 -1Q${String(30 + bend)} 50 30 101`}
      fill="none"
      stroke={C.mark}
      strokeWidth="3"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

/** One leaf for the child. Two yellow leaves for something to do together. */
const Stem = ({ together, bend, last }: { together: boolean; bend: number; last: boolean }) => (
  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[60px]">
    <StemLine bend={bend} />
    {/* Beside the first line of words, whatever their size */}
    <svg
      viewBox="0 0 60 40"
      className="absolute top-[calc(0.625rem+0.75em-19px)] left-0 w-[60px] overflow-visible"
    >
      <Leaf x={30} y={28} turn={58} size={0.84} c={together ? C.yolk : C.mark} />
      {together && <Leaf x={30} y={28} turn={-58} size={0.84} c={C.yolk} />}
    </svg>
    {last && (
      <svg viewBox="0 0 60 16" className="absolute top-full left-0 w-[60px] overflow-visible">
        <Stroke d="M30 -1Q28 8 17 11M30 -1Q31 8 29 15M30 -1Q33 7 43 9" c={C.mark} />
      </svg>
    )}
  </span>
);
