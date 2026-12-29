import { useMemo, useState } from "react";
import { Bloom } from "../../ui/art/Bloom";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { goBack } from "../../ui/route";
import { useStays } from "../../ui/useStays";
import type { FamilyChild } from "../children/useChildren";
import { useSecondTap } from "../games/boards/useSecondTap";
import { SUBJECTS } from "../games/games";
import { ProgressContext, useProgress } from "../progress/marks";
import { PickingContext } from "../syllabus/picking";
import { SyllabusList } from "../syllabus/SyllabusList";
import { useSyllabus } from "../syllabus/syllabus";
import { Top } from "../syllabus/Top";
import { makeFor } from "./address";
import { MOST_GOALS } from "./builds";
import type { MakingWork } from "./draft";
import { findGoals, type PickedGoal } from "./goals";

type GoalsPageProps = { child: FamilyChild; work: MakingWork };

/**
 * The same topics, goals and marks as on the page of what a child learns, and here the goals can be
 * picked (MAKE-10 to MAKE-12). The marks are for the parent: nothing about them is ever sent.
 */
export function GoalsPage({ child, work: { draft, change } }: GoalsPageProps) {
  const { subject, year } = draft;
  const [tooMany, setTooMany] = useState(false);
  const isSecondTap = useSecondTap();
  const list = useSyllabus(subject, year);
  const progress = useProgress(child.id, subject);
  const goals = findGoals(list.data, draft.goals);
  const picking = useMemo(() => {
    const picked = draft.goals;
    const isFull = picked.length >= MOST_GOALS;
    return {
      picked,
      isFull,
      toggle: (code: string, at: number | null) => {
        // Two quick taps would pick it and take it off again.
        if (isSecondTap(code, at)) return;
        const isPicked = picked.includes(code);
        setTooMany(isFull && !isPicked);
        if (isPicked) change({ goals: picked.filter((each) => each !== code) });
        else if (!isFull) change({ goals: [...picked, code] });
      },
    };
  }, [draft.goals, change, isSecondTap]);
  const done = () => {
    goBack(makeFor(child.id));
  };
  return (
    <main className="flex min-h-dvh flex-col">
      <Top
        title="What should it practise?"
        tab="Pick what to practise"
        back={<Button onClick={done}>Back</Button>}
        avatar={child.avatar}
        progress={list.data && progress}
      >
        <p className="text-lg">
          Pick up to {MOST_GOALS} things from Year {year} {SUBJECTS[subject]}.
        </p>
      </Top>
      <ProgressContext value={progress}>
        <PickingContext value={picking}>
          <SyllabusList key={child.id} list={list} />
        </PickingContext>
      </ProgressContext>
      <Bar goals={goals} count={draft.goals.length} tooMany={tooMany} done={done} />
    </main>
  );
}

type BarProps = { goals: PickedGoal[]; count: number; tooMany: boolean; done: () => void };

/** What's picked so far, always in sight: three places, and a flower in each one that's taken. */
function Bar({ goals, count, tooMany, done }: BarProps) {
  const { bar, stays } = useStays<HTMLDivElement>();
  return (
    <div
      ref={bar}
      data-held
      className={`z-20 ${stays ? "sticky bottom-0 sideways:static" : "relative"}`}
    >
      {/* The curve of the ground hangs a little over what's below it. */}
      <Land ground="mist" className="pt-1 pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <div className="flex min-w-0 flex-[1_1_min(100%,11rem)] flex-wrap items-center gap-x-4 gap-y-1">
            <span aria-hidden="true" className="flex gap-1.5">
              {Array.from({ length: MOST_GOALS }, (_, i) => {
                const goal = goals[i];
                return (
                  <span key={i} className="grid size-[min(2.75rem,13vw)] place-items-center">
                    {goal ? (
                      <span key={goal.code} className="block w-full animate-pop">
                        <Bloom kind={goal.kind} petals={goal.petals} />
                      </span>
                    ) : (
                      <span className="block size-3/5 rounded-full border-2 border-dashed border-hill" />
                    )}
                  </span>
                );
              })}
            </span>
            <p role="status" className="min-w-0">
              {tooMany
                ? `${String(MOST_GOALS)} is the most for one game. Take one off first.`
                : `${String(count)} of ${String(MOST_GOALS)} picked`}
            </p>
          </div>
          <Button look="main" onClick={done}>
            Done
          </Button>
        </div>
      </Land>
    </div>
  );
}
