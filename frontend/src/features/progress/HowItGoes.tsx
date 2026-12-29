import type { ReactNode } from "react";
import type { Count, State } from "./progress";
import { Sign } from "./Sign";

/** If all of it is in one state, there's nothing to count. */
const ALL: Record<State, string> = {
  well: "is doing well at all of this.",
  practising: "is practising all of this.",
  not: "hasn't practised any of this yet.",
};
const COUNTED: Record<State, string> = {
  well: "doing well",
  practising: "practising",
  not: "not practised yet",
};
/** As wide as each drawing is, so all three are equally high. */
const WIDTHS: Record<State, string> = {
  well: "w-[calc(34px*var(--big))]",
  practising: "w-[calc(21px*var(--big))]",
  not: "w-[calc(27px*var(--big))]",
};
/** The colours of the three drawings */
const PARTS: Record<State, string> = {
  well: "bg-verm",
  practising: "bg-yolk",
  not: "bg-shell",
};
const STATES = ["well", "practising", "not"] as const;

/**
 * How it's going with a whole year, on one line. The bar is one strip of paper, painted as far as
 * they've come, and each number stands beside the plant that the goals below have too.
 */
export function HowItGoes({ name, count }: { name: ReactNode; count: Count }) {
  const parts = STATES.filter((state) => count[state] > 0);
  const [only] = parts;
  if (!only) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-7 gap-y-2.5">
      <div
        aria-hidden="true"
        className="cut cast flex h-[calc(18px*var(--big))] w-full gap-[3px] overflow-hidden bg-far sm:w-[min(24rem,100%)]"
      >
        {parts.map((state) => (
          <span key={state} className={PARTS[state]} style={{ flexGrow: count[state] }} />
        ))}
      </div>
      <p className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1.5">
        {parts.length === 1 ? (
          <span className="flex items-center gap-2.5">
            <Plant state={only} />
            <span>
              {name} {ALL[only]}
            </span>
          </span>
        ) : (
          <>
            <span className="sr-only">{name}: </span>
            {parts.map((state, i) => (
              <span key={state} className="flex items-center gap-2">
                <Plant state={state} />
                <span>
                  <b className="font-display text-[1.3125rem] font-normal">{count[state]}</b>{" "}
                  {COUNTED[state]}
                  {i < parts.length - 1 && <span className="sr-only">, </span>}
                </span>
              </span>
            ))}
          </>
        )}
      </p>
    </div>
  );
}

const Plant = ({ state }: { state: State }) => (
  <span className={`flex-none ${WIDTHS[state]}`}>
    <Sign state={state} kind={state === "well" ? 2 : 0} close />
  </span>
);
