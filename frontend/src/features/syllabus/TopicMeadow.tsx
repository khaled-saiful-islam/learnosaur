import type { Ref } from "react";
import { Bloom, type Petal } from "../../ui/art/Bloom";
import { C, Leaf, Stroke } from "../../ui/art/paint";
import { Land } from "../../ui/Land";
import { useGoOnFrom } from "../../ui/useGoOnFrom";
import { useProgressHere } from "../progress/marks";
import { NoMarks } from "../progress/NoMarks";
import { countOf, petalsOf, topicWords } from "../progress/progress";
import { bringTo } from "./bringTo";
import { MEADOW, placeOf } from "./places";
import type { Topic } from "./syllabus";

/** How tall each stem is, in pixels, so that the meadow isn't a row of soldiers */
const STEMS = [34, 52, 26, 44, 30, 58, 38];

type TopicMeadowProps = { topics: Topic[]; heading?: Ref<HTMLHeadingElement> };

/** Every topic at once: a flower with a petal for each thing to learn. Tap one to go there. */
export function TopicMeadow({ topics, heading }: TopicMeadowProps) {
  const progress = useProgressHere();
  const marks = progress?.marks;
  // The button goes when it worked.
  const meadow = useGoOnFrom<HTMLElement>(Boolean(progress?.wasAsked && !progress.isMissing));
  return (
    <Land ground="hill" className="pt-1 pb-[clamp(56px,8vw,110px)]">
      <nav
        id={MEADOW}
        ref={meadow}
        tabIndex={-1}
        aria-labelledby={`${MEADOW}-name`}
        className="scroll-mt-6"
      >
        <h2
          id={`${MEADOW}-name`}
          ref={heading}
          tabIndex={-1}
          className="text-[clamp(1.625rem,3vw,2.25rem)] sm:text-center"
        >
          Tap a flower to find a topic
        </h2>
        {(!progress || progress.isMissing) && (
          <p className="mt-2 sm:text-center">Each petal is one thing to learn.</p>
        )}
        {progress?.isMissing && <NoMarks {...progress} />}
        {/* On a phone they stand below each other: beside each other, a long name would break. */}
        <ul className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-x-2.5 gap-y-1.5 sm:mt-6 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-3 sm:gap-y-6">
          {topics.map(({ name, objectives }, i) => (
            <li key={placeOf(i)} className="sm:w-[min(100%,max(160px,9rem))]">
              <button
                type="button"
                onClick={() => {
                  bringTo(placeOf(i));
                }}
                className="group flex h-full min-h-12 w-full items-center gap-2 outline-offset-2 sm:flex-col sm:gap-1 sm:outline-offset-4"
              >
                <Growing kind={i} petals={petalsOf(objectives, progress)} />
                <span className="min-w-0 text-left leading-tight sm:text-center">
                  <span className="hyphenate font-bold underline-offset-4 group-hover:underline max-sm:text-base">
                    {name}
                  </span>
                  {progress && !progress.isMissing && (
                    <span
                      className={`mt-1 block text-[0.9375rem] ${marks ? "" : "min-h-[2lh] sm:min-h-[1lh]"}`}
                    >
                      {/* Until we know, a line stays free, so the flowers don't move then. */}
                      {marks &&
                        topicWords(countOf(objectives, marks)).map((part) => (
                          <span key={part} className="inline-block">
                            {part}&nbsp;
                          </span>
                        ))}
                    </span>
                  )}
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
function Growing({ kind, petals }: { kind: number; petals: number | Petal[] }) {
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
