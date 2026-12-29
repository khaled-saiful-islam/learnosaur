import { Avatar } from "../../ui/art/Avatar";
import { Logo } from "../../ui/Logo";
import { Failed, Waiting } from "../../ui/Moments";
import { Redirect, useStep } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import { useChildren, type FamilyChild } from "../children/useChildren";
import type { Subject } from "../games/content";
import { SUBJECTS } from "../games/games";
import { makeWith } from "../making/address";
import { BackToNests } from "../parent-area/BackToNests";
import { ParentSky } from "../parent-area/ParentSky";
import { HowItGoes } from "../progress/HowItGoes";
import { ProgressContext, useProgress, type Progress } from "../progress/marks";
import { countOf } from "../progress/progress";
import { readAddress, syllabusOf } from "./address";
import { LeadsContext, type Leads } from "./picking";
import { useSyllabus, type Syllabus } from "./syllabus";
import { SyllabusList } from "./SyllabusList";
import { Subjects } from "./Subjects";
import { useSubjects } from "./useSubjects";
import { Years } from "./Years";

/** What a child learns in one subject this year, for their parent to read (CURR-2). */
export function SyllabusPage() {
  const { childId, subject, year, code } = readAddress(useStep());
  const family = useChildren();
  if (family.problem)
    return (
      <Failed problem={family.problem.message} tryAgain={family.tryAgain} leave={<BackToNests />} />
    );
  if (!family.data) return <Waiting />;
  const child = family.data.find(({ id }) => id === childId);
  if (!child || !subject) return <Redirect to="/parent" />;
  return <OneSubject child={child} subject={subject} year={year ?? child.year} at={code} />;
}

type OneSubjectProps = {
  child: FamilyChild;
  subject: Subject;
  year: number;
  /** The goal they've just been away from */ at: string | null;
};

function OneSubject({ child, subject, year, at }: OneSubjectProps) {
  const progress = useProgress(child.id, subject);
  const list = useSyllabus(subject, year);
  const { subjects, isWaiting } = useSubjects();
  // Or the other subjects would push the years away when they come, just when a finger is there.
  if (isWaiting) return <Waiting />;
  const isReady = list.problem?.status !== 404;
  // A game is always for the child's own year, so the goals of another one lead nowhere.
  const leads: Leads | null =
    year === child.year
      ? {
          subject,
          at,
          to: (code) => makeWith(child.id, subject, code),
          here: (code) => syllabusOf(child.id, subject, year, code),
        }
      : null;
  return (
    <main className="flex min-h-dvh flex-col">
      <ParentSky
        title={
          <>
            What{" "}
            {year === child.year ? <Nickname>{child.nickname}</Nickname> : `Year ${String(year)}`}{" "}
            learns in {SUBJECTS[subject]}
          </>
        }
        tab={`${SUBJECTS[subject]}, Year ${String(year)}`}
        header={
          <>
            <BackToNests to={child.id} />
            <Logo />
          </>
        }
      >
        {isReady && <InOneSentence child={child} progress={progress} list={list.data} />}
        <Subjects child={child} all={subjects ?? []} subject={subject} year={year} />
        {isReady && <Years child={child} subject={subject} year={year} />}
        <div className="mx-auto mt-3 h-[clamp(96px,13vw,170px)] w-[clamp(140px,19vw,240px)]">
          <Avatar name={child.avatar} />
        </div>
      </ParentSky>
      {/* A new one for each year, so nobody reads last year's list under this year's name. */}
      <ProgressContext value={progress}>
        <LeadsContext value={leads}>
          <SyllabusList key={`${subject} ${String(year)}`} list={list} />
        </LeadsContext>
      </ProgressContext>
    </main>
  );
}

type InOneSentenceProps = { child: FamilyChild; progress: Progress; list: Syllabus | null };

/**
 * How it's going, once we know. The place keeps its height until then, and from year to year.
 * Otherwise the years below it would move under a finger.
 */
function InOneSentence({ child, progress: { marks, isMissing }, list }: InOneSentenceProps) {
  const name = <Nickname>{child.nickname}</Nickname>;
  const goals = list?.areas.flatMap(({ topics }) => topics).flatMap(({ objectives }) => objectives);
  return (
    <div className="mt-3 grid min-h-[min(9.75rem,42vw)] content-center justify-items-center sm:min-h-[7rem] xl:min-h-[3.75rem]">
      {marks && goals ? (
        <HowItGoes name={name} count={countOf(goals, marks)} />
      ) : (
        <p className={`gutter text-center text-lg text-balance ${isMissing ? "" : "animate-late"}`}>
          {name} is in Year&nbsp;{child.year}. Look at any year you like.
        </p>
      )}
    </div>
  );
}
