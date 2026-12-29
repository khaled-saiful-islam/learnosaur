import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bloom } from "../../ui/art/Bloom";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { goBack } from "../../ui/route";
import type { GameType } from "../games/content";
import type { OpenGame } from "../games/games";
import { ParentSky } from "../parent-area/ParentSky";
import { gameAt } from "./address";
import { useChanges, type Change } from "./Changes";
import { DeleteQuestion } from "./DeleteQuestion";
import { Picture } from "./Picture";
import { isSame, onTopOf, problemsIn, type Question } from "./question";
import { Reason } from "./Reason";
import { WhatHappens } from "./WhatHappens";
import { withoutEmpty } from "./WordsBox";

/** What they can do on each drawing */
const HOW: Record<GameType, string> = {
  quick: "Change any words, and tap the right answer.",
  match: "These two halves belong together. Change any words.",
  sort: "Change the words, or tap the nest it belongs in.",
  order: "They're in the right order. Change any words, or swap two.",
  spot: "Change any line, and tap the one with the mistake.",
};

type ChangeQuestionProps = {
  game: OpenGame;
  /** As it is on the server now, as far as we know */ newest: Question;
  onNewest: (game: OpenGame) => void;
};

/** One question, on the same drawing a child gets, with everything on it to change. */
export function ChangeQuestion({ game, newest, onNewest }: ChangeQuestionProps) {
  const { change, theirs, edit, start, save } = useChange(game, newest, onNewest);
  const { was, now, state, problem } = change;
  const [isTried, setIsTried] = useState(false);
  const page = useRef<HTMLElement>(null);
  const held = state === "checking";
  const all = problemsIn(now);
  // Nobody has to hear that a box is empty while they're still writing in it.
  const problems = isTried ? all : withoutEmpty(all);
  const goal = game.goals?.find(({ code }) => code === now.item.goal);

  const leave = () => {
    goBack(gameAt(game.id, now.item.id));
  };
  function pressSave() {
    setIsTried(true);
    const [first] = Object.keys(all);
    // They have to choose between two versions first.
    const waitsFor = first ? `[name="${first}"]` : theirs && "#theirs";
    if (waitsFor) page.current?.querySelector<HTMLElement>(waitsFor)?.focus();
    else if (isSame(was, now)) {
      start(newest);
      leave();
    } else save();
  }

  return (
    <main ref={page} className="flex min-h-dvh flex-col">
      <ParentSky
        title="Change this question"
        tab="Change a question"
        header={
          <>
            <Button onClick={leave}>Back to the game</Button>
            <Logo />
          </>
        }
      >
        <p className="gutter mt-1.5 mb-6 text-center text-lg text-balance">{HOW[now.type]}</p>
        <Picture
          question={now}
          egg={{ subject: game.subject, level: game.level }}
          problems={problems}
          held={held}
          onChange={edit}
        />
      </ParentSky>
      <Land className="flex-1 pt-3 pb-14">
        <div className="grid gap-x-16 gap-y-8 xl:grid-cols-[640px_minmax(0,1fr)]">
          <div>
            <Reason
              why={now.item.why}
              problem={problems.why}
              held={held}
              onChange={(why) => {
                edit({ why });
              }}
            />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button look="main" aria-disabled={held} onClick={pressSave}>
                {held ? "Checking…" : "Save"}
              </Button>
              {!held && !isSame(was, now) && (
                <Button
                  onClick={() => {
                    start(newest);
                    setIsTried(false);
                  }}
                >
                  Put it back as it was
                </Button>
              )}
            </div>
            <WhatHappens
              isChecking={held}
              problem={problem}
              theirs={theirs}
              keepMine={() => {
                start(newest, onTopOf(newest, was, now));
              }}
              useTheirs={() => {
                start(newest);
              }}
            />
            <div className="mt-8">
              <DeleteQuestion game={game} itemId={now.item.id} held={held} onDeleted={leave}>
                Delete this question
              </DeleteQuestion>
            </div>
          </div>
          <Notes practises={goal?.words} />
        </div>
      </Land>
    </main>
  );
}

/** What's good to know, but nobody has to read */
const Notes = ({ practises }: { practises: string | undefined }) => (
  <ul className="grid max-w-[52ch] content-start gap-4 xl:pt-1">
    {practises && (
      <Note kind={2}>
        This question practises: <span className="hyphenate">{practises}</span>
      </Note>
    )}
    <Note kind={3}>AI checks your answer before it's saved.</Note>
    <Note kind={5}>A child who's playing now finishes with the old question.</Note>
  </ul>
);

const Note = ({ kind, children }: { kind: number; children: ReactNode }) => (
  <li className="flex items-start gap-3.5">
    <span className="w-[min(2.5rem,10vw)] flex-none">
      <Bloom kind={kind} petals={8} />
    </span>
    <span className="min-w-0 pt-1.5">{children}</span>
  </li>
);

/** What this parent has written, next to what's on the server. */
function useChange(game: OpenGame, newest: Question, onNewest: (game: OpenGame) => void) {
  const { find, write, save, settle } = useChanges();
  const kept = find(game.id, newest.item.id);
  const change: Change = kept ?? { was: newest, now: newest, state: "writing", problem: null };
  const { was, now, state } = change;
  const isTheSame = isSame(newest, now);
  const isWriting = kept !== undefined && state === "writing" && !isSame(was, now);

  // The reply got lost, but it was saved.
  const isSaved = isWriting && isTheSame;
  useEffect(() => {
    if (isSaved) settle(game.id, change);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when we find out
  }, [isSaved]);
  useEffect(() => {
    if (state === "saved") goBack(gameAt(game.id, newest.item.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it's saved
  }, [state]);

  return {
    change,
    /** Someone else changed it too, since this parent started. */
    theirs: isWriting && !isTheSame && !isSame(newest, was) ? newest : null,
    edit: (part: Partial<Question["item"]>) => {
      if (state === "writing")
        write(game.id, was, { ...now, item: { ...now.item, ...part } } as Question);
    },
    /** From here on it's a change of `from`. */
    start: (from: Question, words = from) => {
      write(game.id, from, words);
    },
    save: () => void save(game.id, change, onNewest),
  };
}
