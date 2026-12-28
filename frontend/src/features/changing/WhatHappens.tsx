import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ApiError } from "../../api/client";
import { Button } from "../../ui/Button";
import { prefersStillness } from "../../ui/stillness";
import { questionsIn } from "../games/questions";
import { Trouble } from "../making/Trouble";
import { inWords } from "../making/when";
import { contentOf, type Question } from "./question";

type WhatHappensProps = {
  isChecking: boolean;
  problem: ApiError | null;
  /** The other parent changed it too. This is what it says now. */ theirs: Question | null;
  keepMine: () => void;
  useTheirs: () => void;
};

/** Below the button that was pressed, so nothing moves under a finger. */
export function WhatHappens(props: WhatHappensProps) {
  const { isChecking, problem, theirs, keepMine, useTheirs } = props;
  return (
    <div className="mt-5 max-w-[640px]">
      <div role="status">{isChecking && <Checking />}</div>
      {theirs && <Both theirs={theirs} {...{ keepMine, useTheirs }} />}
      {problem && !theirs && <WhyNot problem={problem} />}
    </div>
  );
}

/** Come into view, because the button is at the bottom of a small screen. */
function InView({ children }: { children: ReactNode }) {
  const part = useRef<HTMLDivElement>(null);
  useEffect(() => {
    part.current?.scrollIntoView({
      block: "nearest",
      behavior: prefersStillness() ? "auto" : "smooth",
    });
  }, []);
  return (
    <div ref={part} className="scroll-mb-6">
      {children}
    </div>
  );
}

const Checking = () => (
  <InView>
    <p className="text-lg">
      AI is working out the answer, to see if it's the same as yours. That can take up to 45
      seconds.
    </p>
    <p className="mt-2 text-lg">You can go back meanwhile. If it's right, we save it.</p>
  </InView>
);

/** The names of the server's fields, as a parent knows them */
const PARTS: Record<string, string> = {
  ask: "the question",
  choices: "one of the answers",
  text: "the words on the egg",
  group: "this nest",
  left: "the top half",
  right: "the bottom half",
  cards: "one of the plates",
  lines: "one of the lines",
  fix: "the right line",
  why: "the reason",
};

function WhyNot({ problem }: { problem: ApiError }) {
  const { message, fields, retryAfter } = problem;
  const [field] = fields;
  const [until] = useState(() => new Date(Date.now() + retryAfter * 1000));
  return (
    <Trouble
      says={field ? `We can't use ${PARTS[field] ?? "this"}. Change it and try again.` : message}
    >
      {retryAfter > 0 && <p>What you wrote stays here. You can save it {inWords(until)}.</p>}
    </Trouble>
  );
}

type BothProps = Pick<WhatHappensProps, "keepMine" | "useTheirs"> & { theirs: Question };

function Both({ theirs, keepMine, useTheirs }: BothProps) {
  const [question] = questionsIn(contentOf(theirs));
  return (
    <InView>
      <div
        role="group"
        aria-labelledby="theirs"
        className="cut cast grid animate-note gap-3 bg-shell px-5 py-4 text-ink wrap-anywhere"
      >
        <h2 id="theirs" tabIndex={-1} className="text-xl outline-none">
          Someone else changed this question too
        </h2>
        {question && (
          <div>
            <p>Now it says:</p>
            <p className="mt-1.5 font-display text-xl leading-tight">{question.ask}</p>
            {question.choices && <p>{question.choices}</p>}
            <p className="font-bold">Answer: {question.answer}</p>
            <p>{question.why}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <Button className="bg-sky" onClick={keepMine}>
            Keep mine
          </Button>
          <Button className="bg-sky" onClick={useTheirs}>
            Use theirs
          </Button>
        </div>
      </div>
    </InView>
  );
}
