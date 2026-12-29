import { useLayoutEffect, type Ref } from "react";
import { useGoOnFrom } from "../../ui/useGoOnFrom";
import { BesideEachOther } from "./BesideEachOther";
import { comeBackTo, type ComingBack } from "./comeBackTo";
import { InPlace } from "./InPlace";
import type { Area, Objective, Topic } from "./syllabus";
import { NEXT, useOpenTopic } from "./useOpenTopic";

/** Some goals of Practise next, and what they have in common */
export type Part = { title: string; goals: Objective[] };

/** One topic, and which flower it has */
export type Plant = {
  topic: Topic;
  kind: number;
  /** What's in it, if that isn't how it's going with it */ about?: string;
  /** Its goals stand in parts, each with a title. */ parts?: Part[];
};
export type Bed = { name: string; plants: Plant[] };

export type ShapeProps = {
  /** The first row, Practise next. Unseen, it only keeps the place for it. */
  next: (Plant & { isSeen: boolean }) | null;
  /** The areas of the subject, with their topics */ beds: Bed[];
  open: number | null;
  choose: (kind: number | null) => void;
  /** All of the list, to go on from */ list: Ref<HTMLElement>;
};

type TopicsProps = {
  areas: Area[];
  /** They come back from this goal, and go on from there. */ goal: ComingBack | null;
  /** They asked again for the list, so go on from it. */ asked: boolean;
};

/** Practise next: what's hardest so far, and what's new to try. Either part may be missing. */
function practiseNext(hard: Objective[], fresh: Objective[]): Plant {
  const parts = [
    { title: "What's hardest so far", goals: hard },
    { title: "New to try", goals: fresh },
  ].filter(({ goals }) => goals.length > 0);
  const only = hard.length > 0 ? "Good to practise again" : "Something new to try";
  return {
    topic: { name: "Practise next", objectives: [...hard, ...fresh] },
    kind: NEXT,
    // While its place is kept, the longest one.
    about: parts.length === 1 ? only : "What's hard, what's new",
    parts,
  };
}

/** Every topic with its flower, and the goals of the one that's open. */
export function Topics({ areas, goal, asked }: TopicsProps) {
  const topics = areas.flatMap((area) => area.topics);
  const { isWide, isReady, open, choose, hard, fresh, keepsPlace } = useOpenTopic(topics, goal);
  const list = useGoOnFrom<HTMLElement>(asked && isReady);
  useLayoutEffect(() => {
    if (isReady && goal) comeBackTo(goal);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, and then they decide where they are
  }, [isReady]);
  const beds = areas.map(({ name, topics: some }) => ({
    name,
    plants: some.map((topic) => ({ topic, kind: topics.indexOf(topic) })),
  }));
  if (!isReady)
    return (
      <p role="status" className="animate-late py-10 text-center">
        Opening…
      </p>
    );
  const isSeen = hard.length + fresh.length > 0;
  const next = { ...practiseNext(hard, fresh), isSeen };
  const Shape = isWide ? BesideEachOther : InPlace;
  return (
    <Shape
      next={isSeen || keepsPlace ? next : null}
      beds={beds}
      open={open}
      choose={choose}
      list={list}
    />
  );
}
