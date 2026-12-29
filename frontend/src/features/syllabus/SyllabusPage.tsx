import { Failed, Waiting } from "../../ui/Moments";
import { Redirect, useStep } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import { useChildren, type FamilyChild } from "../children/useChildren";
import type { Subject } from "../games/content";
import { SUBJECTS } from "../games/games";
import { makeWith } from "../making/address";
import { BackToNests } from "../parent-area/BackToNests";
import { HowItGoes } from "../progress/HowItGoes";
import { ProgressContext, useProgress } from "../progress/marks";
import { countOf } from "../progress/progress";
import { readAddress, syllabusOf } from "./address";
import type { ComingBack } from "./comeBackTo";
import { LeadsContext, WhyNoGamesContext, type Leads } from "./picking";
import { useSyllabus } from "./syllabus";
import { SyllabusList } from "./SyllabusList";
import { Subjects } from "./Subjects";
import { Top } from "./Top";
import { useSubjects } from "./useSubjects";
import { Years } from "./Years";

const longer = (one: string, other: string) => (other.length > one.length ? other : one);

/** What a child learns in one subject this year, for their parent to read (CURR-2). */
export function SyllabusPage() {
  const { childId, subject, year, code, isNext } = readAddress(useStep());
  const family = useChildren();
  if (family.problem)
    return (
      <Failed problem={family.problem.message} tryAgain={family.tryAgain} leave={<BackToNests />} />
    );
  if (!family.data) return <Waiting />;
  const child = family.data.find(({ id }) => id === childId);
  if (!child || !subject) return <Redirect to="/parent" />;
  const at = code === null ? null : { code, isNext };
  return <OneSubject child={child} subject={subject} year={year ?? child.year} at={at} />;
}

type OneSubjectProps = {
  child: FamilyChild;
  subject: Subject;
  year: number;
  /** The goal they've just been away from */ at: ComingBack | null;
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
          to: (code) => makeWith(child.id, subject, code),
          here: (code, isNext) => syllabusOf(child.id, subject, year, code, isNext),
        }
      : null;
  const goals = list.data?.areas
    .flatMap(({ topics }) => topics)
    .flatMap(({ objectives }) => objectives);
  const name = <Nickname>{child.nickname}</Nickname>;
  return (
    <main data-long className="flex min-h-dvh flex-col">
      <Top
        title={
          <>
            What {year === child.year ? name : `Year ${String(year)}`} learns in {SUBJECTS[subject]}
          </>
        }
        longest={`What ${longer(child.nickname, "Year 6")} learns in ${(subjects ?? [subject]).map((it) => SUBJECTS[it]).reduce(longer)}`}
        tab={`${SUBJECTS[subject]}, Year ${String(year)}`}
        back={<BackToNests to={child.id} />}
        avatar={child.avatar}
        progress={list.data && progress}
        tools={
          <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2.5">
            <Subjects child={child} all={subjects ?? []} subject={subject} year={year} />
            {isReady && <Years child={child} subject={subject} year={year} />}
          </div>
        }
      >
        {isReady && progress.marks && goals && (
          <HowItGoes name={name} count={countOf(goals, progress.marks)} />
        )}
      </Top>
      <ProgressContext value={progress}>
        <LeadsContext value={leads}>
          <WhyNoGamesContext
            value={
              leads ? null : (
                <>
                  Games are always for {name}'s own year, Year&nbsp;{child.year}.
                </>
              )
            }
          >
            {/* A new one for each child and year, so nobody reads one under the name of another. */}
            <SyllabusList key={`${child.id} ${subject} ${String(year)}`} list={list} goal={at} />
          </WhyNoGamesContext>
        </LeadsContext>
      </ProgressContext>
    </main>
  );
}
