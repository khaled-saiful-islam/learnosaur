import { useLayoutEffect, useRef, type ReactNode } from "react";
import { GameEgg } from "../../ui/art/GameEgg";
import { goAcross, goTo, Link } from "../../ui/route";
import { tapTime } from "../games/boards/useSecondTap";
import { useMarks } from "../progress/marks";
import { howManyRight, STATE_WORDS, stateOf } from "../progress/progress";
import { Sign } from "../progress/Sign";
import { useLeads, usePicking, type Leads, type Picking } from "./picking";
import { Stem } from "./Stem";
import type { Objective } from "./syllabus";

type LineProps = Objective & {
  /** The flower of its topic */ kind: number;
  bend: number;
  last: boolean;
};

/**
 * On a phone the topic's name stays at the top. This margin counts only when something brings the
 * line into view, and keeps it from ending up behind that name, which has up to three lines.
 */
const BELOW_NAME = "column:scroll-mt-[min(8.5rem,35vw)]";

/** One thing to learn */
export function Line({ code, words, practice, kind, bend, last }: LineProps) {
  const picking = usePicking();
  const marks = useMarks();
  const together = practice === "together";
  const isPicked = !together && Boolean(picking?.picked.includes(code));
  const state = marks && !together ? stateOf(marks.get(code)) : null;
  const grown = state === "not" ? null : state;
  const line = <Words code={code} words={words} together={together} isPicked={isPicked} />;
  return (
    <li className={`relative ${BELOW_NAME} pt-2.5 pb-1.5 pl-[74px] ${picking ? "-mr-[10px]" : ""}`}>
      <Stem together={together} bend={bend} last={last} isBare={grown !== null}>
        {grown && <Sign state={grown} kind={kind} />}
      </Stem>
      {together ? line : <Tappable code={code}>{line}</Tappable>}
      {together && (
        <span className="block font-bold text-yolk">
          Do this one together
          {picking && (
            <span className="block">A game can't practise it, so you can't pick it.</span>
          )}
        </span>
      )}
    </li>
  );
}

/** What a tap on a line does: pick it, or make a game for it. */
function Tappable({ code, children }: { code: string; children: ReactNode }) {
  const picking = usePicking();
  const leads = useLeads();
  if (picking)
    return (
      <Pick code={code} picking={picking}>
        {children}
      </Pick>
    );
  if (leads)
    return (
      <MakeIt code={code} leads={leads}>
        {children}
      </MakeIt>
    );
  return children;
}

type WordsProps = { code: string; words: string; together: boolean; isPicked: boolean };

/** What there is to learn. Below it, how it's going, with a place that's free until we know. */
function Words({ code, words, together, isPicked }: WordsProps) {
  const marks = useMarks();
  const mark = marks?.get(code);
  const state = stateOf(mark);
  const number = (
    <span className={`text-[0.9375rem] whitespace-nowrap ${isPicked ? "text-land" : "text-far"}`}>
      {code}
    </span>
  );
  return (
    <>
      <span className="hyphenate">{words}</span>{" "}
      {together ? (
        number
      ) : (
        <span className="mt-0.5 block text-[0.9375rem]">
          {marks && (
            <>
              <span className="mr-1.5">
                <span className={state === "not" ? "" : "font-bold"}>{STATE_WORDS[state]}</span>
                {mark && `: ${howManyRight(mark)}`}
              </span>{" "}
            </>
          )}
          {number}
        </span>
      )}
    </>
  );
}

type MakeItProps = { code: string; leads: Leads; children: ReactNode };

/** All of the line leads to a new game for it. The egg says so. */
function MakeIt({ code, leads: { subject, to, here, at }, children }: MakeItProps) {
  const link = useRef<HTMLAnchorElement>(null);
  const isBack = at === code;
  useLayoutEffect(() => {
    if (!isBack) return;
    link.current?.focus({ preventScroll: true });
    link.current?.scrollIntoView({ block: "center" });
  }, [isBack]);
  return (
    <Link
      ref={link}
      to={to(code)}
      go={(path) => {
        // Back then leads to this line.
        goAcross(here(code));
        goTo(path);
      }}
      className={`cut -my-1 -ml-[10px] flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-1 pl-[10px] transition-colors duration-150 hover:bg-shell/10 ${BELOW_NAME}`}
    >
      {/* With very large text the egg goes below the words. */}
      <span className="min-w-0 flex-[1_1_min(100%,8rem)]">
        <span className="sr-only">Make a game: </span>
        {children}
      </span>
      <span className="w-[26px] flex-none">
        <GameEgg subject={subject} level="medium" />
      </span>
    </Link>
  );
}

type PickProps = { code: string; picking: Picking; children: ReactNode };

/**
 * A line that can be picked for a game. The checkbox itself lies over all of it, unseen, so all of
 * it can be tapped, and all of it comes into view for the keyboard. The box that's drawn says it's
 * picked.
 */
function Pick({ code, picking: { picked, isFull, toggle }, children }: PickProps) {
  const isPicked = picked.includes(code);
  return (
    <label className="cut relative -my-1 -ml-[10px] flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 px-[10px] py-1.5 transition-colors duration-150 hover:bg-shell/10 has-checked:bg-yolk has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-yolk">
      <input
        type="checkbox"
        checked={isPicked}
        aria-disabled={isFull && !isPicked}
        onChange={({ nativeEvent }) => {
          toggle(code, tapTime(nativeEvent as MouseEvent));
        }}
        className={`peer absolute inset-0 size-full cursor-pointer appearance-none outline-none ${BELOW_NAME}`}
      />
      {/* With very large text the box goes below the words. */}
      <span className="min-w-0 flex-[1_1_min(100%,8rem)]">{children}</span>
      <span
        aria-hidden="true"
        className="size-8 flex-none rounded-[9px_7px_10px_8px] bg-shell p-1.5 peer-aria-disabled:bg-shell/40"
      >
        {isPicked && (
          <svg viewBox="0 0 24 24">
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
  );
}
