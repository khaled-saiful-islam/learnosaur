import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GameEgg } from "../../ui/art/GameEgg";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { prefersStillness } from "../../ui/stillness";
import { NestAndSign, Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import type { OpenGame } from "./games";
import { useShares, type Change } from "./useShares";

type Sharing = ReturnType<typeof useShares>;

type ShareProps = {
  game: OpenGame;
  family: FamilyChild[];
  sharing: Sharing;
  /** Goes between the nests, with the egg */ children: ReactNode;
};

/** The game's egg between the children's nests. Sharing puts it in one of them, or in both. */
export function Share({ game, family, sharing, children }: ShareProps) {
  const { has, start } = sharing;
  const [first, second] = family;
  // Only an egg that's put in now drops in. The others were there already.
  const [alreadyIn] = useState(game.shared_with);
  const nest = (child: FamilyChild, place: string) => (
    <div
      className={`grid w-full max-w-[calc(300px*var(--big))] justify-items-center gap-3 ${place}`}
    >
      <NestAndSign
        avatar={child.avatar}
        note={`Year ${String(child.year)}`}
        eggs={
          has(child)
            ? [
                <span key="egg" className={alreadyIn.includes(child.id) ? "" : "animate-drop"}>
                  <GameEgg {...game} />
                </span>,
              ]
            : []
        }
      >
        <Nickname>{child.nickname}</Nickname>
      </NestAndSign>
      <Button
        className="max-w-full"
        onClick={() => {
          start(has(child) ? { take: child } : { put: [child] });
        }}
      >
        {has(child) ? "Take out of " : "Put in "}
        <Nickname>{child.nickname}</Nickname>'s nest
      </Button>
    </div>
  );
  return (
    // In rem, so large text counts too: a name must fit on its sign.
    <div className="@container mt-5">
      <div className="mx-auto grid nests max-w-[calc(var(--page)*0.875)] items-end justify-items-center gap-x-2.5 gap-y-7 px-4 @[46rem]:grid-cols-[1fr_auto_1fr] @[46rem]:items-start">
        <div className="col-span-full grid justify-items-center gap-4 @[46rem]:order-2 @[46rem]:col-span-1">
          <div data-egg={game.id} className="w-[calc(clamp(120px,17vw,200px)*var(--big))]">
            <GameEgg {...game} />
          </div>
          {children}
          {first && second && !has(first) && !has(second) && (
            <Button
              onClick={() => {
                start({ put: [first, second] });
              }}
            >
              Put in both nests
            </Button>
          )}
        </div>
        {first &&
          nest(first, second ? "@[46rem]:order-1" : "@max-[46rem]:col-span-full @[46rem]:order-1")}
        {second && nest(second, "@[46rem]:order-3")}
      </div>
    </div>
  );
}

type ShareNewsProps = Pick<ShareProps, "game" | "family" | "sharing">;

/** What just happened, or what to answer first. It's on the ground, so the sky never moves. */
export function ShareNews({ game, family, sharing }: ShareNewsProps) {
  const { asking, message, problem, goAhead, cancel } = sharing;
  const news = useRef<HTMLParagraphElement>(null);
  const all = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // On a phone it's below the screen. A question comes into view by itself.
    if (message || problem)
      all.current?.scrollIntoView({
        block: "nearest",
        behavior: prefersStillness() ? "auto" : "smooth",
      });
  }, [message, problem]);
  useEffect(() => {
    // The button they pressed may be gone. Then go on from here.
    if (message && document.activeElement === document.body) news.current?.focus();
  }, [message]);
  return (
    <div ref={all} className="mx-auto grid max-w-[620px] scroll-mb-6 gap-4 text-center">
      <p
        role="status"
        ref={news}
        tabIndex={-1}
        className="cut mx-auto w-fit bg-mint font-bold text-ink outline-none wrap-anywhere not-empty:px-5 not-empty:py-3"
      >
        {message}
      </p>
      {asking && (
        <Question change={asking} family={family} year={game.year} {...{ goAhead, cancel }} />
      )}
      {problem && <Notice>{problem.message}</Notice>}
    </div>
  );
}

type QuestionProps = {
  change: Change;
  family: FamilyChild[];
  year: number;
  goAhead: () => void;
  cancel: () => void;
};

function Question({ change, family, year, goAhead, cancel }: QuestionProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    // Bring them to the question, and back to where they were when it's answered.
    const before = document.activeElement;
    heading.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);
  const [first, second] = family;
  const taken = "take" in change ? <Nickname>{change.take.nickname}</Nickname> : null;
  return (
    <div
      role="group"
      aria-labelledby="share-question"
      className="cut cast bg-shell px-6 py-5 text-ink"
    >
      <h2
        id="share-question"
        ref={heading}
        tabIndex={-1}
        className="text-2xl outline-none wrap-anywhere"
      >
        {taken ? <>Take it out of {taken}'s nest?</> : "Put it in both nests?"}
      </h2>
      <p className="mt-2 wrap-anywhere">
        {taken && <>{taken} can't play it any more. The stars are kept.</>}
        {!taken && first && second && (
          <>
            This is a Year {year} game. <Nickname>{first.nickname}</Nickname> is in Year{" "}
            {first.year}, and <Nickname>{second.nickname}</Nickname> is in Year {second.year}.
          </>
        )}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Button className="bg-yolk" onClick={goAhead}>
          {taken ? "Take out" : "Put in both nests"}
        </Button>
        <Button className="bg-sky" onClick={cancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
