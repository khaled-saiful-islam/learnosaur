import type { ReactNode } from "react";
import type { Count, State } from "./progress";
import { Sign } from "./Sign";

/** Only the first number says what is counted. */
const things = (count: number) => `${String(count)} ${count === 1 ? "thing" : "things"}`;

/** If all of it is in one state, there's nothing to count. */
const ALL: Record<State, string> = {
  well: "is doing well at all of this",
  practising: "is practising all of this",
  not: "hasn't practised any of this yet",
};

/** As wide as each drawing is, so the words are equally far from all three. */
const WIDTHS: Record<State, string> = {
  well: "w-[44px] sm:w-[56px]",
  practising: "w-[27px] sm:w-[33px]",
  not: "w-[31px] sm:w-[38px]",
};

/**
 * How it's going, in one sentence. Each part of it stands beside its own plant, and the list below
 * has the same plants. So nobody needs an explanation.
 */
export function HowItGoes({ name, count }: { name: ReactNode; count: Count }) {
  const { well, practising, not } = count;
  const parts: { state: State; words: ReactNode }[] = [
    { state: "well" as const, count: well, words: <>is doing well at {things(well)}</> },
    {
      state: "practising" as const,
      count: practising,
      words: <>is practising {well ? practising : things(practising)}</>,
    },
    {
      state: "not" as const,
      count: not,
      words: <>hasn't practised {not} yet</>,
    },
  ].filter((part) => part.count > 0);
  return (
    <p className="gutter mx-auto flex w-fit max-w-full flex-col items-start gap-x-9 gap-y-1.5 font-display text-[min(1.25rem,5.6vw)] sm:text-2xl leading-tight sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
      {parts.map(({ state, words }, i) => (
        <span key={state} className="flex min-w-0 items-center gap-2.5">
          {/* On a phone they're below each other, and so are the words. */}
          <span className="grid w-[44px] flex-none justify-items-center sm:w-auto">
            <span className={WIDTHS[state]}>
              <Sign state={state} kind={i === 0 ? 2 : 0} close />
            </span>
          </span>
          <span className="min-w-0 text-left text-balance">
            {i === 0 && <>{name} </>}
            {i > 0 && i === parts.length - 1 && "and "}
            {parts.length === 1 ? ALL[state] : words}
            {i < parts.length - 1 ? ", " : "."}
          </span>
        </span>
      ))}
    </p>
  );
}
