import { Bloom } from "../../ui/art/Bloom";
import { Smile } from "../../ui/art/Smile";
import { useBusy } from "../../ui/Busy";
import { goTo } from "../../ui/route";
import { makeFor, GOALS } from "./address";
import { MOST_GOALS } from "./builds";
import type { PickedGoal } from "./goals";
import { GoalWords } from "../syllabus/GoalWords";

type PickedProps = {
  childId: string;
  /** "Year 3 Maths" */ list: string;
  goals: PickedGoal[];
  /** How many, also while we can't show them */ count: number;
  takeOff: (code: string) => void;
};

/** What the game will practise. Nothing is fine too: then the words below decide. */
export function Picked({ childId, list, goals, count, takeOff }: PickedProps) {
  const { busy } = useBusy();
  return (
    <section aria-label="What it practises" className="mt-7">
      {goals.length > 0 && (
        <ul className="mb-3 grid gap-2">
          {goals.map(({ code, words, kind, petals }) => (
            <li
              key={code}
              className="cut cast flex flex-wrap items-center gap-x-3 bg-shell py-1.5 pr-2 pl-3"
            >
              <span className="w-10 shrink-0">
                <Bloom kind={kind} petals={petals} />
              </span>
              <span className="min-w-0 flex-[1_1_min(100%,8rem)] leading-snug font-bold">
                <GoalWords>{words}</GoalWords>
              </span>
              <button
                type="button"
                aria-label={`Take off: ${words}`}
                aria-disabled={busy}
                onClick={() => {
                  if (!busy) takeOff(code);
                }}
                className="cut ml-auto grid size-[48px] flex-none place-content-center hover:bg-pink"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5">
                  <path
                    d="M4 4L16 16M16 4L4 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        aria-disabled={busy}
        onClick={() => {
          if (!busy) goTo(makeFor(childId, GOALS));
        }}
        className="cut flex w-full items-center justify-between gap-3.5 border-2 border-ink px-5 py-3 text-left font-bold hover:bg-shell/60"
      >
        <span className="min-w-0">
          {count > 0 ? "Change what it practises" : `Pick what to practise from ${list}`}
        </span>
        <span className="text-[1.75rem] leading-none">
          <Smile />
        </span>
      </button>
      <p className="mt-1.5">
        {count > 0
          ? `${String(count)} of ${String(MOST_GOALS)} picked.`
          : "You can skip this. Write what you want below, and we'll find the closest match."}
      </p>
    </section>
  );
}
