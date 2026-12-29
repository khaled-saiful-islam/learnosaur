import type { ReactNode } from "react";
import { goAcross, goTo, Link } from "../../ui/route";
import { tapTime } from "../games/boards/useSecondTap";
import { useProgressHere } from "../progress/marks";
import { howManyRight, STATE_WORDS, stateOf } from "../progress/progress";
import { Sign } from "../progress/Sign";
import { idOf } from "./comeBackTo";
import { GoalWords } from "./GoalWords";
import { useLeads, usePicking, type Leads, type Picking } from "./picking";
import type { Objective } from "./syllabus";

/**
 * What stands in a line: the words, how it's going, and what to do. With room they're three
 * columns. With less, how it's going moves below the words, and on a phone the button does too.
 */
const LINE =
  "flex flex-wrap items-center gap-x-3 gap-y-1.5 @[30rem]:gap-x-5 @[30rem]:grid @[30rem]:grid-cols-[minmax(0,1fr)_auto]";
const WITH_STATE = "@[42rem]:grid-cols-[minmax(0,1fr)_11.5rem_auto]";
const WORDS = "min-w-0 basis-full @[42rem]:col-auto @[42rem]:row-auto @[30rem]:col-start-1";
const STATE = "min-w-0 flex-1 basis-[min(9rem,100%)] @[30rem]:col-start-1 @[42rem]:col-auto";
const ACT =
  "max-w-full flex-none @[30rem]:col-start-2 @[30rem]:row-span-2 @[30rem]:row-start-1 @[42rem]:col-auto @[42rem]:row-span-1";

/** On a phone the topic's name stays at the top. What's brought into view then stops below it. */
export const BELOW_NAME = "column:scroll-mt-[calc(var(--name,0px)+8px)]";

/** If the marks can't be had, their column isn't there either. */
const useLine = () => `${LINE} ${useProgressHere()?.isMissing ? "" : WITH_STATE}`;

/** One thing to learn, that a game can practise */
export function Goal(goal: Objective) {
  const picking = usePicking();
  const leads = useLeads();
  const line = useLine();
  if (picking) return <PickLine {...goal} picking={picking} />;
  return (
    <li className={`${line} ${BELOW_NAME} py-2.5`}>
      <Words {...goal} /> <HowItIs code={goal.code} /> {leads && <MakeIt {...goal} leads={leads} />}
    </li>
  );
}

const Words = ({ words, code, from }: Objective) => (
  <span className={`${WORDS} text-pretty`}>
    <GoalWords>{words}</GoalWords> <Code>{code}</Code>
    {from && <span className="hyphenate block text-[0.9375rem] text-hill">{from}</span>}
  </span>
);

/** Small, for whoever wants to look it up */
export const Code = ({ children }: { children: ReactNode }) => (
  <span className="text-[0.9375rem] whitespace-nowrap text-hill">{children}</span>
);

/** How it's going, with its own plant. The place is free until we know. */
function HowItIs({ code }: { code: string }) {
  const progress = useProgressHere();
  if (!progress || progress.isMissing) return null;
  const mark = progress.marks?.get(code);
  const state = stateOf(mark);
  return (
    <span
      className={`${STATE} flex min-h-[2.75rem] items-center gap-2 leading-tight @[30rem]:min-h-[1.875rem] @[42rem]:min-h-[2.75rem]`}
    >
      {progress.marks && (
        <>
          <span data-sign className="w-[calc(30px*var(--big))] flex-none">
            <span className="block animate-pop">
              <Sign state={state} kind={state === "well" ? 2 : 0} />
            </span>
          </span>
          <span className="min-w-0">
            <span className={state === "not" ? "text-hill" : "font-bold"}>
              {STATE_WORDS[state]}
            </span>
            {mark && (
              <>
                <span className="sr-only @[30rem]:not-sr-only @[42rem]:sr-only">:</span>{" "}
                <span className="block text-[0.9375rem] @[30rem]:inline @[42rem]:block">
                  {howManyRight(mark)}
                </span>
              </>
            )}
          </span>
        </>
      )}
    </span>
  );
}

/** Leads to a new game for this goal. Back leads here again. */
const MakeIt = ({ code, words, from, leads: { to, here } }: Objective & { leads: Leads }) => (
  <Link
    id={idOf(code)}
    aria-label={`Make a game: ${words}`}
    to={to(code)}
    go={(path) => {
      // Back then leads to this line, in the same place of the list.
      goAcross(here(code, from !== undefined));
      goTo(path, { keepPlace: false });
    }}
    className={`${ACT} cut cast grid min-h-12 place-content-center bg-sky px-4 py-2 leading-tight font-bold transition-colors duration-150 hover:bg-yolk focus-visible:outline-ink ${BELOW_NAME}`}
  >
    Make a game
  </Link>
);

/**
 * A line that can be picked for a game. The checkbox itself lies over all of it, unseen, so all of
 * it can be tapped, and all of it comes into view for the keyboard. The box that's drawn says it's
 * picked. On yellow the small words are as dark as the others, or they'd be too pale to read.
 */
function PickLine({
  picking: { picked, isFull, toggle },
  ...goal
}: Objective & { picking: Picking }) {
  const isPicked = picked.includes(goal.code);
  const line = useLine();
  return (
    <li className="-mx-[12px]">
      <label
        className={`${line} cut relative px-[12px] py-2.5 transition-colors duration-150 hover:bg-sky/60 has-checked:bg-yolk has-checked:[--color-hill:var(--color-ink)] has-focus-visible:outline-3 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ink`}
      >
        <input
          type="checkbox"
          checked={isPicked}
          aria-disabled={isFull && !isPicked}
          onChange={({ nativeEvent }) => {
            toggle(goal.code, tapTime(nativeEvent as MouseEvent));
          }}
          className={`peer absolute inset-0 size-full cursor-pointer appearance-none outline-none ${BELOW_NAME}`}
        />
        <Words {...goal} /> <HowItIs code={goal.code} />
        <span
          aria-hidden="true"
          className={`${ACT} size-9 rounded-[9px_7px_10px_8px] bg-shell p-1.5 shadow-[inset_0_0_0_2.5px_var(--color-hill)] peer-aria-disabled:opacity-35`}
        >
          {isPicked && (
            <svg data-tick viewBox="0 0 24 24">
              <path
                d="M4 13L10 19L20 5"
                fill="none"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-ink"
              />
            </svg>
          )}
        </span>
      </label>
    </li>
  );
}
