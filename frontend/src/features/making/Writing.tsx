import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import { useSave } from "../../api/useSave";
import { Button } from "../../ui/Button";
import { lengthOf } from "../../ui/letters";
import { Logo } from "../../ui/Logo";
import type { FamilyChild } from "../children/useChildren";
import { SUBJECTS } from "../games/games";
import { useIsOpen } from "../games/useIsOpen";
import { BackToNests } from "../parent-area/BackToNests";
import { useSyllabus } from "../syllabus/syllabus";
import { useSubjects } from "../syllabus/useSubjects";
import { isOver, LONGEST_PROMPT, type Build } from "./builds";
import { Dock } from "./Dock";
import type { MakingWork } from "./draft";
import { findGoals } from "./goals";
import { Picked } from "./Picked";
import { PromptBox } from "./PromptBox";
import { Sentence } from "./Sentence";
import { Trouble } from "./Trouble";
import { useIdea } from "./useIdea";
import { useLeft } from "./useLeft";
import { inWords } from "./when";
import { EXAMPLES } from "./words";

/** A build that didn't become a game */
export type Miss = { id: string; problem: string; instead: string | null };

type WritingProps = {
  child: FamilyChild;
  family: FamilyChild[];
  work: MakingWork;
  /** Why the last try gave no game */ miss: Miss | null;
  onStart: (build: Build) => void;
};

/** What the first try became, if it arrived at all. */
async function find(id: string) {
  try {
    return await api<Build>(`/api/builds/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** The server can't make anything from these words. With only a child's name, nothing is left. */
const isAboutPrompt = (problem: ApiError | null) =>
  problem?.status === 422 && (problem.fields.length === 0 || problem.fields.includes("prompt"));

/** The page Make a game, until something is being made (MAKE-1 to MAKE-4, MAKE-7, MAKE-8). */
export function Writing({ child, family, work, miss, onStart }: WritingProps) {
  const { draft, change, again } = work;
  const { subject, year, level, type, goals: codes, prompt } = draft;
  const { subjects, kinds } = useSubjects();
  const ways = kinds?.[subject] ?? null;
  // They chose another subject, or it comes from an older game or from words this tab kept.
  const isWayGone = type !== null && ways !== null && !ways.includes(type);
  useEffect(() => {
    if (isWayGone) change({ type: null });
  }, [isWayGone, change]);
  const list = useSyllabus(subject, year);
  const goals = findGoals(list.data, codes);
  // Without the list we can't show them, but they're still picked.
  const picked = list.data ? goals.map(({ code }) => code) : codes;
  const left = useLeft();
  const starting = useSave();
  const idea = useIdea(work);
  const [nothingYet, setNothingYet] = useState(false);
  // Not if they've read it and changed something since: then it's about another game.
  const isOld = work.sent?.id === miss?.id && work.sent?.isTold && draft.id !== miss?.id;
  const [missed, setMissed] = useState(isOld ? null : miss);
  // Meanwhile they may have begun the next game. Then its words are in the box, or none yet.
  const [isNext] = useState(draft.id !== miss?.id);
  const whose = work.isBeingMade ? "the game that's being made" : "your next game";
  const box = useRef<HTMLTextAreaElement>(null);
  const wrongId = useId();
  /** They may have left with Back. Then nothing may open, and the game will be on their home page. */
  const isOpen = useIsOpen();
  const open = (build: Build) => {
    if (isOpen()) onStart(build);
  };

  /** One message at a time, about the last thing they did. */
  function forgetTroubles() {
    starting.forget();
    idea.forget();
    setNothingYet(false);
    setMissed(null);
  }

  const isEmpty = picked.length === 0 && prompt.trim() === "";
  function make() {
    forgetTroubles();
    if (isEmpty) {
      setNothingYet(true);
      return;
    }
    idea.stop(); // They don't want to wait for it.
    if (lengthOf(prompt) > LONGEST_PROMPT) {
      box.current?.focus();
      return;
    }
    void starting.save(async () => {
      const { sent } = work;
      // Its reply may have been lost, and then this game is being made already. One is enough.
      const isLost = sent && !sent.hasArrived && sent.id !== draft.id;
      const first = isLost && (await find(sent.id));
      if (first && !isOver(first)) {
        open(first);
        return;
      }
      if (isLost && !first) work.takeBack(sent.id, null); // It never got there.
      const ask = draft.id === miss?.id ? work.renew() : draft;
      work.addSent({
        id: ask.id,
        childId: child.id,
        hasArrived: false,
        isTold: false,
        subject: ask.subject,
      });
      try {
        const json = { ...ask, goals: picked, prompt: prompt.trim() };
        const build = await api<Build>("/api/builds", { method: "POST", json });
        work.setArrived(ask.id);
        open(build);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        // The server said no, so this one isn't being made. An earlier one perhaps still is.
        // Without an answer we don't know.
        if (error.status >= 400 && error.status < 500) work.takeBack(ask.id, sent);
        if (error.status !== 429) throw error;
        left.noneFor(error.retryAfter);
      }
    });
  }

  function suggest() {
    forgetTroubles();
    void idea.ask(picked);
  }

  const problem = starting.problem ?? idea.problem;
  const wrong = isAboutPrompt(starting.problem) ? wrongId : null;
  // Once for each answer: they go on where something has to change.
  useEffect(() => {
    if (isAboutPrompt(starting.problem)) box.current?.focus({ preventScroll: true });
  }, [starting.problem]);
  return (
    <main className="flex min-h-dvh flex-col">
      <header className="gutter mx-auto flex w-full max-w-(--page) flex-wrap items-center justify-between gap-3 py-3.5">
        <BackToNests to={child.id} isFar={again !== null} />
        <Logo />
      </header>
      <div className="gutter mx-auto w-full max-w-(--page) flex-1 pt-1 pb-[clamp(64px,9vw,120px)]">
        <div className="max-w-[780px] md:w-[calc(100%-26vw)] md:min-w-[55%] xl:w-full">
          <Sentence child={child} family={family} work={work} subjects={subjects} ways={ways} />
          {subjects && !subjects.includes(subject) && (
            <p role="status" className="mt-4 max-w-[60ch] font-bold wrap-anywhere">
              We can't make {SUBJECTS[subject]} games right now. Tap “{SUBJECTS[subject]}” to choose
              another subject.
            </p>
          )}
          {again && (
            <p className="mt-4 max-w-[60ch] wrap-anywhere">
              This is “{again.title}” again. Change what you like: you get a new game, and the old
              one stays.
              {again.year !== year &&
                ` That one was for Year ${String(again.year)}, so pick goals for Year ${String(year)}.`}
            </p>
          )}
          <Picked
            childId={child.id}
            list={`Year ${String(year)} ${SUBJECTS[subject]}`}
            goals={goals}
            count={picked.length}
            takeOff={(code) => {
              change({ goals: codes.filter((each) => each !== code) });
            }}
          />
          <div className="mt-7">
            {missed && (
              <Trouble says={missed.problem}>
                {missed.instead && (
                  <div className="grid justify-items-start gap-2.5">
                    <p className="wrap-anywhere">This would work: “{missed.instead}”</p>
                    <Button
                      className="bg-sky"
                      onClick={() => {
                        work.suggest({ prompt: missed.instead ?? "" });
                        setMissed(null);
                      }}
                    >
                      Use these words
                    </Button>
                  </div>
                )}
                <p>
                  {isNext && prompt.trim() !== "" && `These are the words for ${whose}. `}
                  {!isNext && "What you wrote is still here. Change it if you like, and try again."}
                  {isNext && work.before && "What you wrote before can come back."}
                </p>
              </Trouble>
            )}
            {nothingYet && isEmpty && (
              <Trouble says="There's nothing to make yet.">
                <p>
                  Pick something to practise, write a few words here, or let us suggest something.
                </p>
              </Trouble>
            )}
            {problem && <Trouble says={problem.message} id={wrongId} />}
            <PromptBox
              ref={box}
              example={EXAMPLES[subject]}
              work={work}
              optional={picked.length > 0}
              thinking={idea.thinking}
              suggest={suggest}
              wrong={wrong}
              onChange={(words) => {
                if (wrong) starting.forget();
                change({ prompt: words });
                setNothingYet(false);
              }}
              onBack={() => {
                box.current?.focus();
              }}
            />
          </div>
        </div>
      </div>
      <Dock egg={{ subject, level }} avatar={child.avatar}>
        {left.until ? (
          <p role="status" className="max-w-[34ch] font-bold">
            That's all for now. You can make the next one {inWords(left.until)}.
          </p>
        ) : (
          <>
            <Button look="main" onClick={make}>
              {starting.saving ? "Starting…" : "Make this game"}
            </Button>
            {left.count !== null && (
              <p>
                {left.count} game{left.count === 1 ? "" : "s"} left today
              </p>
            )}
          </>
        )}
      </Dock>
    </main>
  );
}
