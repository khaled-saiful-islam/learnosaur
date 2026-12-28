import type { Ref } from "react";
import { Bloom } from "../../ui/art/Bloom";
import { C, Leaf, Stroke } from "../../ui/art/paint";
import { Land } from "../../ui/Land";
import { bringTo } from "./bringTo";
import { MEADOW, placeOf } from "./places";
import type { Topic } from "./syllabus";

/** How tall each stem is, in pixels, so that the meadow isn't a row of soldiers */
const STEMS = [34, 52, 26, 44, 30, 58, 38];

type TopicMeadowProps = { topics: Topic[]; heading?: Ref<HTMLHeadingElement> };

/** Every topic at once: a flower with a petal for each thing to learn. Tap one to go there. */
export function TopicMeadow({ topics, heading }: TopicMeadowProps) {
  return (
    <Land ground="hill" className="pt-1 pb-[clamp(56px,8vw,110px)]">
      <nav id={MEADOW} aria-labelledby={`${MEADOW}-name`} className="scroll-mt-6">
        <h2
          id={`${MEADOW}-name`}
          ref={heading}
          tabIndex={-1}
          className="text-[clamp(1.625rem,3vw,2.25rem)] sm:text-center"
        >
          Tap a flower to find a topic
        </h2>
        <p className="mt-2 sm:text-center">Each petal is one thing to learn.</p>
        <ul className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-x-2.5 gap-y-1.5 sm:mt-6 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-3 sm:gap-y-6">
          {topics.map(({ name, objectives }, i) => (
            <li key={placeOf(i)} className="sm:w-[min(100%,max(160px,9rem))]">
              <button
                type="button"
                onClick={() => {
                  bringTo(placeOf(i));
                }}
                className="group flex h-full min-h-12 w-full items-center gap-2 outline-offset-2 sm:flex-col sm:gap-1 sm:outline-offset-4"
              >
                <Growing kind={i} petals={objectives.length} />
                <span className="hyphenate min-w-0 text-left leading-tight font-bold underline-offset-4 group-hover:underline max-sm:text-base sm:text-center">
                  {name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </Land>
  );
}

/** On a phone there's only room for the flower itself. */
function Growing({ kind, petals }: { kind: number; petals: number }) {
  const stem = STEMS[kind % STEMS.length] ?? 34;
  return (
    <span className="shrink-0 sm:flex sm:h-[136px] sm:flex-col sm:items-center sm:justify-end">
      <span className="relative z-10 block w-[44px] transition-[rotate] duration-300 group-hover:rotate-12 max-sm:my-1 sm:w-[76px]">
        <Bloom kind={kind} petals={petals} />
      </span>
      <svg
        width="48"
        height={stem}
        viewBox={`-24 ${String(-stem)} 48 ${String(stem)}`}
        aria-hidden="true"
        className="-mt-2 block overflow-visible max-sm:hidden"
      >
        <Stroke
          d={`M0 0Q${String(kind % 2 ? 6 : -6)} ${String(-stem / 2)} 0 ${String(-stem - 16)}`}
          c={C.mark}
          width={3.4}
        />
        <Leaf x={0} y={0} turn={-58} size={0.72} c={C.mark} />
        <Leaf x={0} y={0} turn={58} size={0.72} c={C.mark} />
      </svg>
    </span>
  );
}
