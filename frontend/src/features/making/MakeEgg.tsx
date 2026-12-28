import { useEffect, useId, useState, type ReactNode } from "react";
import { PaintedEgg } from "../../ui/art/Egg";
import { LOOKS } from "../../ui/Button";
import { Link } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import { makeFor } from "./address";
import { isGoing, isOver, type Build } from "./builds";
import { onItsWay } from "./draft";
import { useBuild } from "./useBuild";

type MakeEggProps = {
  /** Whose nest is open. The parent can still change that on the next page. */ childId: string;
  family: string[];
  /** A new game is there now. */ onReady: () => void;
};

/**
 * An egg without any paint, between the nests: the way to a new game. If this tab has asked for
 * one, the egg shows how far it is, because a parent doesn't have to wait on the other page.
 */
export function MakeEgg({ childId, family, onReady }: MakeEggProps) {
  const [sent] = useState(() => onItsWay(family));
  // It leads to the child it's for, whoever's nest is open now.
  if (sent) return <OnItsWay childId={sent.childId} buildId={sent.id} onReady={onReady} />;
  return <Blank childId={childId} />;
}

const Blank = ({ childId }: { childId: string }) => (
  <EggLink to={makeFor(childId)} painted={0}>
    <span className="absolute inset-x-[10%] top-[43%] text-center font-display text-[min(1.75rem,12vw)] leading-[1.05] text-verm-deep md:text-[clamp(1.75rem,2.6vw,2.5rem)]">
      Make a game
    </span>
  </EggLink>
);

/**
 * While the egg leads to one child's game, this is the way to a game for the other child. It's with
 * the open nest, not beside the egg: there it would push the nests from under a finger.
 */
export function MakeForThisChild({ child, family }: { child: FamilyChild; family: string[] }) {
  const [sent] = useState(() => onItsWay(family));
  if (!sent || sent.childId === child.id) return null;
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

type OnItsWayProps = { childId: string; buildId: string; onReady: () => void };

function OnItsWay({ childId, buildId, onReady }: OnItsWayProps) {
  const { data, problem } = useBuild(buildId);
  const isReady = data?.step === "ready";
  const says = useId();
  useEffect(() => {
    if (isReady) onReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each game
  }, [isReady]);
  // It never got there, or we can't ask. Their words are still on the page itself.
  if (problem) return <Blank childId={childId} />;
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
        {whatToSay(data)}
      </span>
    </EggLink>
  );
}

function whatToSay(build: Build | null) {
  if (build?.step === "ready") return "Your new game is ready!";
  if (build && isOver(build)) return "We couldn't make your game. See why";
  return "Making your game…";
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
