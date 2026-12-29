import { useEffect, useId, useState, type ReactNode } from "react";
import { PaintedEgg } from "../../ui/art/Egg";
import { GoldenEgg, Light } from "../../ui/art/GoldenEgg";
import { LOOKS } from "../../ui/Button";
import { Link } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import type { Subject } from "../games/content";
import { makeFor } from "./address";
import { isGoing, isOver, type Build } from "./builds";
import { onTheirWay } from "./draft";
import { useBuild } from "./useBuild";

type MakeEggProps = {
  /** Whose nest is open. The parent can still change that on the next page. */ childId: string;
  family: FamilyChild[];
  /** A new game is there now. */ onReady: () => void;
};

/**
 * An egg without any paint, between the nests: the way to a new game. If this tab has asked for
 * one, the egg shows how far it is, because a parent doesn't have to wait on the other page. With
 * more than one, each has its own egg, in the order of the nests.
 */
export function MakeEgg({ childId, family, onReady }: MakeEggProps) {
  const [sent] = useState(() => onTheirWay(family));
  const [newest] = sent;
  if (!newest) return <Blank childId={childId} />;
  const eggs = family.flatMap(({ id, nickname }) =>
    sent.filter((each) => each.childId === id).map((each) => ({ ...each, nickname })),
  );
  return (
    <div className="flex w-full flex-wrap items-end justify-center gap-x-2.5 gap-y-4 @[46rem]:max-w-[min(480px,calc(2*max(9.5rem,clamp(150px,17vw,220px))+0.625rem))]">
      {eggs.map(({ id, childId: its, nickname, subject }) => (
        // It leads to the child it's for, whoever's nest is open now.
        <OnItsWay
          key={id}
          childId={its}
          buildId={id}
          subject={subject}
          name={eggs.length > 1 ? nickname : null}
          // It never got there, or we can't ask. Their words are still on the page itself.
          instead={id === newest.id && <Blank childId={its} />}
          onReady={onReady}
        />
      ))}
    </div>
  );
}

/** The brightest thing on the page. The words are on a sign, so the light never makes them hard to read. */
const Blank = ({ childId }: { childId: string }) => (
  <div className="relative isolate mt-[calc(44px*var(--big))] mb-[calc(24px*var(--big))] w-[min(100%,15rem)] [--egg:calc(clamp(136px,13vw,184px)*var(--big))]">
    <Link to={makeFor(childId)} className="peer group grid justify-items-center outline-offset-8">
      <span className="block w-(--egg) animate-rock">
        <span className="block transition-[rotate,scale] duration-200 group-hover:scale-107 group-hover:-rotate-4">
          <GoldenEgg />
        </span>
      </span>
      <span className="cut cast relative -mt-[1.6rem] bg-plum px-6 py-3 text-center font-display text-[min(1.75rem,11vw)] leading-[1.05] text-sun transition-[scale,background-color] duration-200 group-hover:scale-105 group-hover:bg-verm-deep group-hover:text-shell">
        Make a game
      </span>
    </Link>
    <Light />
  </div>
);

/**
 * While every egg leads to the other child's games, this is the way to a game for this one. It's with
 * the open nest, not beside the egg: there it would push the nests from under a finger.
 */
export function MakeForThisChild({ child, family }: { child: FamilyChild; family: FamilyChild[] }) {
  const [sent] = useState(() => onTheirWay(family));
  if (sent.length === 0 || sent.some(({ childId }) => childId === child.id)) return null;
  return (
    <Link
      to={makeFor(child.id)}
      className={`${LOOKS.light} inline-flex max-w-full items-center gap-3 font-bold`}
    >
      <span className="w-7 shrink-0">
        <PaintedEgg painted={1} hatched={false} />
      </span>
      <span>
        Make a game for <Nickname>{child.nickname}</Nickname>
      </span>
    </Link>
  );
}

const PAINTED = { reading: 0, writing: 1, checking: 2, ready: 3, refused: 0, failed: 0 };

type OnItsWayProps = {
  childId: string;
  buildId: string;
  subject?: Subject;
  /** Whose game it is, if there's another one to tell it from */ name: string | null;
  /** What's here if we can't say how it goes */ instead: ReactNode;
  onReady: () => void;
};

function OnItsWay({ childId, buildId, subject, name, instead, onReady }: OnItsWayProps) {
  const { data, problem } = useBuild(buildId);
  const isReady = data?.step === "ready";
  const says = useId();
  useEffect(() => {
    if (isReady) onReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each game
  }, [isReady]);
  if (problem) return instead;
  return (
    <EggLink
      to={makeFor(childId, buildId)}
      painted={data ? PAINTED[data.step] : 0}
      moves={!data || isGoing(data)}
      subject={subject}
      namedBy={says}
    >
      <span
        role="status"
        id={says}
        className="cut mt-2 block bg-shell px-4 py-2 text-center leading-snug font-bold group-hover:bg-sun"
      >
        <WhatToSay build={data} name={name} />
      </span>
    </EggLink>
  );
}

function WhatToSay({ build, name }: { build: Build | null; name: string | null }) {
  const whose = (your: string) =>
    name ? (
      <>
        <Nickname>{name}</Nickname>'s
      </>
    ) : (
      your
    );
  if (build?.step === "ready") return <>{whose("Your")} new game is ready!</>;
  if (build && isOver(build)) return <>We couldn't make {whose("your")} game. See why</>;
  return <>Making {whose("your")} game…</>;
}

type EggLinkProps = {
  to: string;
  painted: number;
  moves?: boolean;
  subject?: Subject;
  /** Where its name is. A browser doesn't look for one inside a status. */ namedBy?: string;
  children: ReactNode;
};

const EggLink = ({ to, painted, moves = false, subject, namedBy, children }: EggLinkProps) => (
  <div className="relative isolate w-[min(100%,max(158px,9.5rem))] [--egg:calc(clamp(104px,10vw,150px)*var(--big))] md:w-[max(9.5rem,clamp(150px,17vw,220px))]">
    <Link
      to={to}
      aria-labelledby={namedBy}
      className="peer group relative block w-full outline-offset-8"
    >
      <span
        className={`mx-auto block w-(--egg) max-w-full transition-[rotate,scale] duration-200 group-hover:scale-104 group-hover:-rotate-4 ${moves ? "animate-rock" : ""}`}
      >
        <PaintedEgg painted={painted} hatched={false} subject={subject} />
      </span>
      {children}
    </Link>
    <Light />
  </div>
);
