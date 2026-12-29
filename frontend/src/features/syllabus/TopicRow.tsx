import type { ComponentProps } from "react";
import { useProgressHere } from "../progress/marks";
import { countOf, topicWords } from "../progress/progress";
import { usePicking } from "./picking";
import type { Topic } from "./syllabus";
import { TopicFlower } from "./TopicFlower";

type TopicRowProps = ComponentProps<"button"> & {
  topic: Topic;
  kind: number;
  /** Instead of how it's going */ about?: string;
  /** Then it's paper, like what it opens. */ isOpen: boolean;
  nameId?: string;
};

/** How many of its goals are picked */
const PICKED = "min-w-[5.25rem] flex-none px-2.5 py-1 text-center text-[0.9375rem]";

/** A topic in the list: its flower, its name, and in a few words how it's going. */
export function TopicRow({
  topic,
  kind,
  about,
  isOpen,
  nameId,
  className = "",
  ...rest
}: TopicRowProps) {
  const progress = useProgressHere();
  const picking = usePicking();
  const here = topic.objectives.filter(({ code }) => picking?.picked.includes(code)).length;
  const isInPlace = "aria-expanded" in rest;
  const marks = progress?.marks;
  return (
    <button
      type="button"
      className={`group flex min-h-[calc(48px*var(--big))] w-full items-center gap-[12px] py-1 pl-[12px] text-left transition-colors duration-150 focus-visible:-outline-offset-3 ${isOpen ? "text-ink focus-visible:outline-ink" : "text-shell hover:bg-shell/10"} ${className}`}
      {...rest}
    >
      <span className="w-[calc(38px*var(--big))] flex-none transition-[rotate] duration-300 group-hover:rotate-12">
        <TopicFlower topic={topic} kind={kind} onPaper={isOpen} />
      </span>
      {/* With large text, how many are picked stands below the name. */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5 leading-tight">
        <span className="min-w-0 flex-[1_1_6rem]">
          <span id={nameId} data-name className="hyphenate block font-bold">
            {topic.name}
          </span>
          {/* Until we know, its line stays free, so nothing moves then. */}
          {progress && !progress.isMissing && (
            <span className="block min-h-[1lh] text-[0.9375rem]">
              {about ??
                (marks &&
                  topicWords(countOf(topic.objectives, marks)).map((part) => (
                    <span key={part} className="inline-block">
                      {part}&nbsp;
                    </span>
                  )))}
            </span>
          )}
        </span>
        {here > 0 ? (
          <span className={`${PICKED} cut animate-pop bg-yolk font-bold text-ink`}>
            {here} picked
          </span>
        ) : (
          // Its goals are right below. Without this place they'd move when one is picked.
          picking && isInPlace && isOpen && <span className={PICKED}>&nbsp;</span>
        )}
      </span>
      {isInPlace && <Fold isOpen={isOpen} />}
    </button>
  );
}

/** It opens here, below the name. */
const Fold = ({ isOpen }: { isOpen: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={`w-[calc(20px*var(--big))] flex-none transition-[rotate] duration-200 ${isOpen ? "rotate-180" : ""}`}
  >
    <path
      d="M4 9q8 9 16 0"
      fill="none"
      strokeWidth="3.4"
      strokeLinecap="round"
      className="stroke-current"
    />
  </svg>
);
