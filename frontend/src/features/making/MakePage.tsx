import { useEffect, useState } from "react";
import { Button } from "../../ui/Button";
import { Failed, Waiting } from "../../ui/Moments";
import { goAcross, Redirect, useStep } from "../../ui/route";
import { useChildren, type FamilyChild } from "../children/useChildren";
import { BackToNests } from "../parent-area/BackToNests";
import { OneGame } from "../parent-area/OneGame";
import { GOALS, makeFor, readAddress, type GoalInAddress } from "./address";
import { Building } from "./Building";
import { isOver, type Build } from "./builds";
import { useDraft, type MakingWork } from "./draft";
import { GoalsPage } from "./GoalsPage";
import { useBuild } from "./useBuild";
import { Writing } from "./Writing";

/**
 * Make a game (MAKE-1 to MAKE-13). The address says for whom, and once a game is being made also
 * which one, so loading the page again goes on with the same game.
 */
export function MakePage() {
  const { childId, step, goal } = readAddress(useStep());
  const family = useChildren();
  if (family.problem)
    return (
      <Failed problem={family.problem.message} tryAgain={family.tryAgain} leave={<BackToNests />} />
    );
  if (!family.data) return <Waiting />;
  const child = family.data.find(({ id }) => id === childId);
  if (!child) return <Redirect to="/parent" />;
  // With the child as its key, nothing on the page stays when they choose another one.
  return <Making key={child.id} child={child} family={family.data} step={step} goal={goal} />;
}

type MakingProps = { child: FamilyChild; family: FamilyChild[] };

type MakingStep = { step: string; goal: GoalInAddress | null };

function Making({ child, family, step, goal }: MakingProps & MakingStep) {
  const work = useDraft(child, family);
  // The game they asked for last, if they come back to the page before it's ready
  const [unfinished] = useState(work.sent?.id === work.draft.id ? work.draft.id : null);
  if (goal) return <WithGoal goal={goal} child={child} work={work} />;
  if (step === GOALS) return <GoalsPage child={child} work={work} />;
  if (step) return <OneBuild key={step} id={step} child={child} family={family} work={work} />;
  if (unfinished && unfinished === work.draft.id)
    return <Redirect to={makeFor(child.id, unfinished)} />;
  return <Start child={child} family={family} work={work} />;
}

type WithGoalProps = { goal: GoalInAddress; child: FamilyChild; work: MakingWork };

/**
 * Pick the goal that brought them here, and take it out of the address. So it isn't picked again
 * when the page is loaded again. Both happen at once: the page is drawn again with the goal in it.
 */
function WithGoal({ goal: { subject, code }, child, work: { startWith } }: WithGoalProps) {
  useEffect(() => {
    startWith({ subject, code });
  }, [startWith, subject, code]);
  return <Redirect to={makeFor(child.id)} />;
}

type WithWork = MakingProps & { work: MakingWork };

const Start = ({ child, ...rest }: WithWork) => (
  <Writing
    child={child}
    {...rest}
    miss={null}
    onStart={({ id }) => {
      goAcross(makeFor(child.id, id));
    }}
  />
);

/** One build, from the moment it was asked for until there's a game, or a reason why not. */
function OneBuild({ id, child, family, work }: WithWork & { id: string }) {
  const { data, problem, isOld, tryAgain } = useBuild(id);
  const { setReady, setArrived, setMissed } = work;
  const isOurs = work.sent?.id === id;
  const isThere = data !== null;
  useEffect(() => {
    if (isThere) setArrived(id);
  }, [isThere, id, setArrived]);
  const isReady = data?.step === "ready";
  useEffect(() => {
    if (isReady) setReady(id);
  }, [isReady, id, setReady]);
  const isMissed = data !== null && isOver(data);
  useEffect(() => {
    if (isMissed) setMissed(id);
  }, [isMissed, id, setMissed]);

  // The words never got there, so they're all that's left of it.
  if (problem?.status === 404 && isOurs) return <Start child={child} family={family} work={work} />;
  if (problem)
    return (
      <Failed problem={problem.message} tryAgain={tryAgain} leave={<BackToNests to={child.id} />} />
    );
  if (!data) return <Waiting />;
  if (data.step === "ready" && data.game_id)
    return (
      <OneGame id={data.game_id} madeFor={child.id}>
        <Button
          className="mt-8"
          onClick={() => {
            goAcross(makeFor(child.id));
            window.scrollTo(0, 0);
          }}
        >
          Make another game
        </Button>
      </OneGame>
    );
  if (data.step === "reading" || data.step === "writing" || data.step === "checking")
    return (
      <Building
        child={child}
        step={data.step}
        isOld={isOld}
        asked={work.draft.id === id ? work.draft : null}
        isAgain={work.again !== null}
      />
    );
  return (
    <Writing
      child={child}
      family={family}
      work={work}
      miss={missOf(data)}
      onStart={(build) => {
        goAcross(makeFor(child.id, build.id));
      }}
    />
  );
}

const missOf = ({ id, problem, instead }: Build) => ({
  id,
  problem: problem ?? "We couldn't make this game.",
  instead,
});
