import { useEffect, useState } from "react";
import { Bloom } from "../../ui/art/Bloom";
import { Scenery } from "../../ui/art/Scenery";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { PageHeading } from "../../ui/Page";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import { LEVELS, SUBJECTS } from "../games/games";
import { BackToNests } from "../parent-area/BackToNests";
import { useSyllabus } from "../syllabus/syllabus";
import type { Step } from "./builds";
import type { Draft } from "./work";
import { findGoals } from "./goals";
import { Workshop } from "./Workshop";
import { WAYS } from "./words";
import { GoalWords } from "../syllabus/GoalWords";

type Work = Extract<Step, "reading" | "writing" | "checking">;

const STEPS: { step: Work; words: string }[] = [
  { step: "reading", words: "Reading what you asked for" },
  { step: "writing", words: "Writing the questions" },
  { step: "checking", words: "Checking every answer" },
];
/** Most games are ready before this. */
const LONG_MS = 80_000;

function whatHappens(step: Work, isAgain: boolean) {
  if (step === "reading") return "First we read what you asked for.";
  if (step === "checking")
    return "Now every question is answered again, without looking, to be sure the answer is right.";
  return isAgain
    ? "Some questions weren't good enough, so we're writing new ones."
    : "We write a few more questions than we need, and keep the good ones.";
}

type BuildingProps = {
  child: FamilyChild;
  step: Work;
  /** We can't reach the server, so this may not be the latest. */ isOld: boolean;
  /** Only if it was asked for in this tab */ asked: Draft | null;
  /** It's another one like an older game, so the page they came from is that game's. */
  isAgain: boolean;
};

/** A game on its way: what happens right now, and that nobody has to wait here (MAKE-9). */
export function Building({ child, step, isOld, asked, isAgain }: BuildingProps) {
  const [seen, setSeen] = useState<Work[]>([step]);
  if (seen.at(-1) !== step) setSeen([...seen, step]);
  const isChecked = seen.includes("checking");
  const [isLong, setIsLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLong(true);
    }, LONG_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="@container relative isolate overflow-clip">
        <Scenery />
        {/* In rem, so large text counts too. */}
        <div className="@[62rem]:grid @[62rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] @[62rem]:grid-rows-[auto_1fr]">
          <header className="gutter mx-auto flex w-full max-w-(--page) flex-wrap items-center justify-between gap-3 py-3.5 @[62rem]:col-span-2">
            <BackToNests to={child.id} isFar={isAgain} />
            <Logo />
          </header>
          {/* On wide screens the dark hill grows with the width. The words stay above it. */}
          <div className="gutter pt-2 @max-[62rem]:text-center @[62rem]:pt-[4vw] @[62rem]:pr-0 @[62rem]:pb-[13vw] @[62rem]:pl-[calc(5vw+max(0px,50vw-640px))]">
            <PageHeading tab="Making a game">
              Making a game for <Nickname>{child.nickname}</Nickname>
            </PageHeading>
            <p
              role="status"
              className="mt-3 max-w-[34ch] text-lg text-balance @max-[62rem]:mx-auto @max-[62rem]:min-h-[4.5em]"
            >
              {isOld
                ? "We can't reach Learnosaur right now. Your game is still being made, and we'll keep looking."
                : whatHappens(step, isChecked)}
            </p>
          </div>
          {/* Beside the words it leaves room for the tail, which is longer than its paper. */}
          <div className="mx-auto mt-6 w-[min(100%,520px)] pb-[clamp(20px,4.4vw,64px)] @[62rem]:mt-2 @[62rem]:mr-[max(8%,calc(50%-26rem))] @[62rem]:w-[min(82%,640px)] @[62rem]:self-end">
            <Workshop
              step={step}
              painted={isChecked ? 2 : step === "writing" ? 1 : 0}
              subject={asked?.subject}
            />
          </div>
        </div>
      </div>
      <Land className="flex-1 pt-3 pb-14">
        <Steps step={step} />
        <p className="mt-7 max-w-[60ch] text-lg">
          {isLong
            ? "This one takes a little longer. It's still going."
            : "This takes about a minute."}{" "}
          You don't have to wait here. When it's ready, you'll find it on your home page.
        </p>
        {asked && <Asked asked={asked} />}
      </Land>
    </main>
  );
}

/** A bud for each step. It opens when that step is over. */
function Steps({ step }: { step: Work }) {
  const now = STEPS.findIndex((each) => each.step === step);
  return (
    <div className="@container">
      <ol aria-label="What happens" className="grid gap-x-8 gap-y-3 @[42rem]:grid-cols-3">
        {STEPS.map(({ step: each, words }, i) => (
          <li
            key={each}
            aria-current={i === now ? "step" : undefined}
            className={`flex items-center gap-3.5 font-display text-[min(1.375rem,9vw)] leading-tight ${i > now ? "opacity-65" : ""}`}
          >
            <span className="grid size-[min(3.25rem,15vw)] flex-none place-items-center">
              {i < now && (
                <span className="block w-full animate-bloom">
                  <Bloom kind={i + 2} petals={8} />
                </span>
              )}
              {i === now && (
                <span className="block w-7/10 animate-rock">
                  <Bloom kind={i + 2} petals={2} />
                </span>
              )}
              {i > now && <span className="block size-3.5 rounded-full bg-shell/70" />}
            </span>
            <span>
              {words}
              {i < now && <span className="sr-only">: done</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Their own words, so they know it's the right game */
function Asked({ asked: { subject, year, level, type, goals: codes, prompt } }: { asked: Draft }) {
  const goals = findGoals(useSyllabus(subject, year).data, codes);
  return (
    <section className="cut cast mt-7 max-w-[62ch] bg-shell px-[min(1.25rem,5vw)] py-4 text-ink">
      <h2 className="text-xl">You asked for</h2>
      <p className="mt-1.5">
        {SUBJECTS[subject]} for Year {year}, {LEVELS[level]}
        {type && `, played by ${WAYS[type]}`}
      </p>
      {goals.length > 0 && (
        <ul className="mt-2 grid gap-1">
          {goals.map(({ code, words, kind, petals }) => (
            <li key={code} className="flex items-center gap-2.5">
              <span className="w-[min(2rem,9vw)] flex-none">
                <Bloom kind={kind} petals={petals} />
              </span>
              <span className="min-w-0">
                <GoalWords>{words}</GoalWords>
              </span>
            </li>
          ))}
        </ul>
      )}
      {prompt.trim() && <p className="mt-2 wrap-anywhere">“{prompt.trim()}”</p>}
    </section>
  );
}
