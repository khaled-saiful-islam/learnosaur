import { useLayoutEffect, useRef, type CSSProperties, type Ref } from "react";
import { prefersStillness } from "../../ui/stillness";
import { tapTime, useSecondTap } from "../games/boards/useSecondTap";
import { Goals } from "./Goals";
import { TopicRow } from "./TopicRow";
import type { Plant, ShapeProps } from "./Topics";
import { coveredByBar } from "./useFitsScreen";
import { useNameStays } from "./useNameStays";

/** This much of the screen should show what has just opened, or all of it if it's less. */
const ENOUGH = 0.45;

/**
 * On a phone or a tablet: only the topics, and the one that's tapped opens in its place. Its name
 * stays under the finger, also when another one above it closes, and then at the top of the screen
 * while its goals go by.
 */
export function InPlace({ next, beds, open, choose, list }: ShapeProps) {
  const isSecondTap = useSecondTap();
  const tapped = useRef<{ row: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!tapped.current) return;
    const { row, top } = tapped.current;
    tapped.current = null;
    // Its own place, because the name itself may only be held at the top by now.
    const place = row.closest("li") ?? row;
    window.scrollBy(0, place.getBoundingClientRect().top - top);
    showEnoughOf(row);
  }, [open]);
  const inPlace = (plant: Plant) => (
    <TopicInPlace
      key={plant.topic.name}
      plant={plant}
      isOpen={plant.kind === open}
      onTap={(row, at) => {
        if (isSecondTap(plant.topic.name, at)) return;
        tapped.current = { row, top: row.getBoundingClientRect().top };
        choose(plant.kind === open ? null : plant.kind);
      }}
    />
  );
  return (
    <div ref={list as Ref<HTMLDivElement>} role="group" tabIndex={-1} aria-label="Topics">
      {next && <ul className={`mb-5 ${next.isSeen ? "" : "invisible"}`}>{inPlace(next)}</ul>}
      {beds.map(({ name, plants }) => (
        <div key={name} className="not-first:mt-6">
          <h2 className="pb-1.5 text-[min(1.3125rem,7.4vw)] text-far">{name}</h2>
          <ul className="grid gap-1">{plants.map(inPlace)}</ul>
        </div>
      ))}
    </div>
  );
}

type TopicInPlaceProps = {
  plant: Plant;
  isOpen: boolean;
  onTap: (row: HTMLElement, at: number | null) => void;
};

function TopicInPlace({ plant, isOpen, onTap }: TopicInPlaceProps) {
  const { topic, kind, about, parts } = plant;
  const { name, stays, covers } = useNameStays(isOpen);
  const id = `topic-${String(kind)}`;
  return (
    <li
      style={{ "--name": `${String(covers)}px` } as CSSProperties}
      className={`-mx-[12px] ${isOpen ? "cut @container bg-shell text-ink" : ""}`}
    >
      <h3
        ref={name}
        className={`z-10 font-read font-normal ${isOpen ? "cut bg-shell" : ""} ${stays ? "column:sticky column:top-0" : ""}`}
      >
        <TopicRow
          topic={topic}
          kind={kind}
          about={about}
          nameId={id}
          isOpen={isOpen}
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${id}-goals` : undefined}
          onClick={(event) => {
            onTap(event.currentTarget, tapTime(event.nativeEvent));
          }}
          className="cut px-[12px] py-2.5"
        />
      </h3>
      {isOpen && (
        <section id={`${id}-goals`} aria-labelledby={id} className="animate-note px-[16px] pb-5">
          <Goals topic={topic} parts={parts} level={4} />
        </section>
      )}
    </li>
  );
}

/** Near the bottom of the screen a topic would open out of sight. Then the page goes up a little. */
function showEnoughOf(row: HTMLElement) {
  const topic = row.closest("li")?.getBoundingClientRect();
  if (!topic || row.ariaExpanded !== "true") return;
  const space = window.innerHeight - coveredByBar();
  const wanted = Math.min(topic.bottom, topic.top + row.offsetHeight + space * ENOUGH);
  const missing = Math.min(wanted - space, topic.top);
  if (missing > 0)
    window.scrollBy({ top: missing, behavior: prefersStillness() ? "auto" : "smooth" });
}
