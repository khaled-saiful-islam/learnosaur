import { useEffect, useRef, useState, type ReactNode } from "react";
import { C } from "../../../ui/art/paint";
import { Head } from "../../games/boards/quick/Flower";
import { RightOne } from "../RightOne";
import { WordsBox } from "../WordsBox";
import { AskPaper } from "./AskPaper";
import { withText, type PictureProps } from "./picture";

/** The words and the paper around them. All flowers have the same, so size says nothing. */
function lookOf(choices: readonly string[]) {
  const longest = Math.max(...choices.map(({ length }) => length));
  if (longest <= 5) return "font-display text-[min(2rem,12vw)]";
  return longest <= 18 ? "font-display text-[min(1.375rem,9vw)]" : "font-bold text-[1.0625rem]";
}

/** How high each one stands above the lowest, where they're all in one row. As in the game. */
const HIGHER = ["lg:pb-2", "lg:pb-14", "lg:pb-6", "lg:pb-16"];

/** Each answer is on its own flower, and the right one is yellow, as when a child has found it. */
export function QuickPicture({ question, problems, held, onChange }: PictureProps<"quick">) {
  const { ask, choices, answer } = question.item;
  // It was decided at the start: a flower mustn't go to another row while someone writes on it.
  const [isLong] = useState(choices.some(({ length }) => length > 18));
  return (
    <>
      <AskPaper
        ask={ask}
        problems={problems}
        held={held}
        onChange={(words) => {
          onChange({ ask: words });
        }}
      />
      <ul
        aria-label="Answers"
        className="mx-auto mt-9 flex w-full max-w-[1080px] flex-wrap items-end justify-center gap-x-1 gap-y-8 px-3"
      >
        {choices.map((text, i) => (
          <li
            key={i}
            className={`relative isolate grid max-w-[330px] flex-1 justify-items-center gap-6 ${isLong ? "basis-[min(100%,14.5rem)]" : "basis-[min(100%,9.5rem)]"} ${HIGHER[i % 4] ?? ""}`}
          >
            <Stem i={i} />
            <FlowerPaper i={i} isRight={i === answer}>
              <WordsBox
                label={`Answer ${String(i + 1)}`}
                name={`choices.${String(i)}`}
                value={text}
                problems={problems}
                held={held}
                className={lookOf(choices)}
                onChange={(words) => {
                  onChange({ choices: withText(choices, i, words) });
                }}
              />
            </FlowerPaper>
            <RightOne
              name="answer"
              says="Right answer"
              of={text}
              picked={i === answer}
              held={held}
              onPick={() => {
                onChange({ answer: i });
              }}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

type FlowerPaperProps = { i: number; isRight: boolean; children: ReactNode };

/** The petals stand around the paper, however large its words make it. */
function FlowerPaper({ i, isRight, children }: FlowerPaperProps) {
  const paper = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = paper.current;
    if (!element) return;
    const watch = new ResizeObserver(() => {
      setSize({ width: element.offsetWidth, height: element.offsetHeight });
    });
    watch.observe(element);
    return () => {
      watch.disconnect();
    };
  }, []);
  return (
    <span
      ref={paper}
      className="relative grid min-h-[92px] w-[calc(100%-36px)] max-w-[270px] lg:min-h-[136px]"
    >
      <Head i={i} state={isRight ? "right" : "open"} {...size} />
      <span
        className={`relative grid content-center rounded-[30px] border-3 border-dotted px-1.5 py-2 ${isRight ? "border-verm bg-yolk" : "border-rose bg-shell"}`}
      >
        {children}
      </span>
    </span>
  );
}

/**
 * From behind the flower down to the paper under it. Where they're all in one row it goes on into
 * the grass. Each leans a little.
 */
const Stem = ({ i }: { i: number }) => (
  <svg
    viewBox="0 0 40 200"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="pointer-events-none absolute top-1/3 left-1/2 -z-10 h-[56%] w-10 -translate-x-1/2 overflow-visible lg:h-[calc(67%+44px)]"
  >
    <path
      d={i % 2 ? "M20 0Q34 110 18 200" : "M20 0Q6 110 22 200"}
      fill="none"
      stroke={C.ink}
      strokeWidth="7"
      vectorEffect="non-scaling-stroke"
      strokeLinecap="round"
    />
  </svg>
);
