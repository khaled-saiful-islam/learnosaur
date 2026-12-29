import { useEffect, useId, useState, type ReactNode } from "react";
import { PaintedEgg } from "../../ui/art/Egg";
import { LOOKS } from "../../ui/Button";
import { Link } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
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
      {eggs.map(({ id, childId: its, nickname }) => (
        // It leads to the child it's for, whoever's nest is open now.
        <OnItsWay
          key={id}
          childId={its}
          buildId={id}
          name={eggs.length > 1 ? nickname : null}
          // It never got there, or we can't ask. Their words are still on the page itself.
          instead={id === newest.id && <Blank childId={its} />}
          onReady={onReady}
        />
      ))}
    </div>
  );
}

const Blank = ({ childId }: { childId: string }) => (
  <EggLink to={makeFor(childId)} painted={0}>
    <span className="absolute inset-x-[10%] top-[43%] text-center font-display text-[min(1.75rem,12vw)] leading-[1.05] text-verm-deep md:text-[clamp(1.75rem,2.6vw,2.5rem)]">
      Make a game
    </span>
  </EggLink>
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
  /** Whose game it is, if there's another one to tell it from */ name: string | null;
  /** What's here if we can't say how it goes */ instead: ReactNode;
  onReady: () => void;
};

function OnItsWay({ childId, buildId, name, instead, onReady }: OnItsWayProps) {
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
  /** Where its name is. A browser doesn't look for one inside a status. */ namedBy?: string;
  children: ReactNode;
};

const EggLink = ({ to, painted, moves = false, namedBy, children }: EggLinkProps) => (
  <Link
    to={to}
    aria-labelledby={namedBy}
    className="group relative block w-[min(100%,max(158px,9.5rem))] outline-offset-8 md:w-[max(9.5rem,clamp(150px,17vw,220px))]"
  >
    <span
      className={`mx-auto block transition-[rotate,scale] duration-200 group-hover:scale-104 group-hover:-rotate-4 ${moves ? "w-[72%] animate-rock" : ""}`}
    >
      <PaintedEgg painted={painted} hatched={false} />
    </span>
    {children}
  </Link>
);
