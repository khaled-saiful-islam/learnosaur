import type { ReactNode } from "react";
import { useProgressHere } from "../progress/marks";
import { allWords, countOf } from "../progress/progress";
import { TopicFlower } from "./TopicFlower";
import type { Plant } from "./Topics";

type SheetHeadProps = { plant: Plant; /** Its name */ children: ReactNode };

/** The head of the sheet: the topic's own flower, its name, and how it's going with all of it. */
export function SheetHead({ plant: { topic, kind, about }, children }: SheetHeadProps) {
  const progress = useProgressHere();
  const marks = progress?.marks;
  return (
    <header className="flex items-center gap-[calc(18px*var(--big))] border-b-4 border-dotted border-far pb-[calc(16px*var(--big))]">
      <span className="w-[calc(72px*var(--big))] flex-none animate-pop">
        <TopicFlower topic={topic} kind={kind} onPaper />
      </span>
      <div className="min-w-0">
        {children}
        {progress && !progress.isMissing && (
          <p className="mt-1 min-h-[1lh]">
            {about ?? (marks && allWords(countOf(topic.objectives, marks)))}
          </p>
        )}
      </div>
    </header>
  );
}
