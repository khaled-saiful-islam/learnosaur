import type { CSSProperties } from "react";
import { C, Leaf, Stroke } from "../../ui/art/paint";
import type { Topic } from "./syllabus";
import { TopicFlower } from "./TopicFlower";

type GrowingProps = {
  topic: Topic;
  kind: number;
  /** No higher than this, in pixels */ most: number | null;
};

/**
 * What's left of the sheet below a short topic: its own flower, growing at the bottom of the paper.
 * It takes only room that's free, before anything else does, and never more than it needs. Where
 * there isn't enough, nothing grows.
 */
export const Growing = ({ topic, kind, most }: GrowingProps) => (
  <div
    aria-hidden="true"
    style={
      most === null ? undefined : ({ "--most": `${String(Math.max(0, most))}px` } as CSSProperties)
    }
    className="relative max-h-[min(calc(242px*var(--big)),var(--most,30dvh))] min-h-0 flex-[1000_0_0px] [container-type:size]"
  >
    <div className="absolute inset-0 hidden [@container(min-height:120px)]:block">
      <svg
        viewBox="0 0 1000 80"
        preserveAspectRatio="none"
        className="absolute bottom-0 h-[calc(56px*var(--big))] w-full"
      >
        <path d="M0 58C200 24 420 40 620 52C780 60 880 18 1000 22V80H0Z" fill="var(--color-sky)" />
      </svg>
      <div className="absolute right-[6%] bottom-[calc(20px*var(--big))] aspect-[11/14] h-[calc(100cqh-52px*var(--big))]">
        <svg viewBox="0 0 110 140" className="absolute inset-0 size-full overflow-visible">
          <Stroke d="M56 140Q50 104 60 60" c={C.mark} width={4} />
          <Leaf x={54} y={128} turn={-60} size={1.25} c={C.mark} />
          <Leaf x={54} y={128} turn={60} size={1.25} c={C.mark} />
          <Leaf x={54} y={104} turn={-52} size={0.9} c={C.mark} />
          <Leaf x={55} y={98} turn={56} size={0.9} c={C.mark} />
        </svg>
        <div className="absolute top-0 left-[17%] w-[74%]">
          <TopicFlower topic={topic} kind={kind} onPaper />
        </div>
      </div>
    </div>
  </div>
);
