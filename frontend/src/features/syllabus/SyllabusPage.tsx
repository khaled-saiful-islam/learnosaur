import { useState } from "react";
import { Avatar } from "../../ui/art/Avatar";
import { Fossil } from "../../ui/art/Fossils";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { Failed, Waiting } from "../../ui/Moments";
import { Notice } from "../../ui/Notice";
import { Redirect, useStep } from "../../ui/route";
import { useGoOnFrom } from "../../ui/useGoOnFrom";
import { Nickname } from "../children/ChildNest";
import { useChildren, type FamilyChild } from "../children/useChildren";
import type { Subject } from "../games/content";
import { SUBJECTS } from "../games/games";
import { BackToNests } from "../parent-area/BackToNests";
import { ParentSky } from "../parent-area/ParentSky";
import { readAddress } from "./address";
import { AreaOfLand, groundOf } from "./AreaOfLand";
import { useSyllabus, type Syllabus } from "./syllabus";
import { TopicMeadow } from "./TopicMeadow";
import { Years } from "./Years";

/** What a child learns in one subject this year, for their parent to read (CURR-2). */
export function SyllabusPage() {
  const { childId, subject, year } = readAddress(useStep());
  const family = useChildren();
  if (family.problem)
    return (
      <Failed problem={family.problem.message} tryAgain={family.tryAgain} leave={<BackToNests />} />
    );
  if (!family.data) return <Waiting />;
  const child = family.data.find(({ id }) => id === childId);
  if (!child || !subject) return <Redirect to="/parent" />;
  return <OneSubject child={child} subject={subject} year={year ?? child.year} />;
}

type OneSubjectProps = { child: FamilyChild; subject: Subject; year: number };

function OneSubject({ child, subject, year }: OneSubjectProps) {
  const name = <Nickname>{child.nickname}</Nickname>;
  return (
    <main className="flex min-h-dvh flex-col">
      <ParentSky
        title={
          <>
            What {year === child.year ? name : `Year ${String(year)}`} learns in {SUBJECTS[subject]}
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
        <p className="gutter mt-2 text-center text-lg text-balance">
          {name} is in Year&nbsp;{child.year}. Look at any year you like.
        </p>
        <Years child={child} subject={subject} year={year} />
        <div className="mx-auto mt-3 h-[clamp(96px,13vw,170px)] w-[clamp(140px,19vw,240px)]">
          <Avatar name={child.avatar} />
        </div>
      </ParentSky>
      {/* A new one for each year, so nobody reads last year's list under this year's name. */}
      <List key={`${subject} ${String(year)}`} subject={subject} year={year} />
    </main>
  );
}

function List({ subject, year }: { subject: Subject; year: number }) {
  const { data, problem, tryAgain } = useSyllabus(subject, year);
  // The button goes while we ask again. Then go on from the list, or from the button.
  const [asked, setAsked] = useState(false);
  const button = useGoOnFrom<HTMLButtonElement>(asked && problem !== null);
  if (data) return <ReadyList list={data} asked={asked} />;
  return (
    <Land ground="hill" className="flex-1 pt-6 pb-24">
      <div className="grid justify-items-center gap-5 text-center">
        {!problem && (
          <p role="status" className="animate-late">
            Opening…
          </p>
        )}
        {problem?.status === 404 && (
          <>
            <span className="w-[120px]">
              <Fossil kind={0} state="stone" />
            </span>
            <p role="status" className="text-lg">
              {problem.message}
            </p>
          </>
        )}
        {problem && problem.status !== 404 && (
          <>
            <Notice>{problem.message}</Notice>
            <Button
              look="main"
              ref={button}
              onClick={() => {
                setAsked(true);
                tryAgain();
              }}
            >
              Try again
            </Button>
          </>
        )}
      </div>
    </Land>
  );
}

function ReadyList({ list, asked }: { list: Syllabus; asked: boolean }) {
  const { areas, year, notice, curriculum, edition } = list;
  const topicsIn = (some: typeof areas) => some.flatMap(({ topics }) => topics);
  const heading = useGoOnFrom<HTMLHeadingElement>(asked);
  return (
    <>
      {areas.length > 0 ? (
        <TopicMeadow topics={topicsIn(areas)} heading={heading} />
      ) : (
        <Land ground="hill" className="pt-6 pb-24 text-center">
          <p className="text-lg">Nothing is on the list for Year {year}.</p>
        </Land>
      )}
      {areas.map((area, i) => (
        <AreaOfLand
          key={area.name}
          area={area}
          layer={i}
          first={topicsIn(areas.slice(0, i)).length}
          note={i === 0 && <HowToRead list={list} />}
        />
      ))}
      <Land ground={groundOf(areas.length)} className="flex-1 pt-4 pb-14">
        <p className="max-w-[60ch]">{notice}</p>
        <p className="mt-2 text-[0.9375rem]">
          {curriculum}, {edition}
        </p>
      </Land>
    </>
  );
}

/** Above the first lines, where a parent meets a code and the leaves. */
function HowToRead({ list: { areas, curriculum } }: { list: Syllabus }) {
  const lines = areas.flatMap(({ topics }) => topics).flatMap(({ objectives }) => objectives);
  const [first] = lines;
  const anyTogether = lines.some(({ practice }) => practice === "together");
  return (
    <div className="mt-3 grid max-w-[62ch] gap-2">
      {first && (
        <p>
          The code after each line, such as {first.code}, is {curriculum}'s own number for it. You
          only need it if you want to look it up.
        </p>
      )}
      {anyTogether && <p>Two yellow leaves mean a game can't help, so do that one together.</p>}
    </div>
  );
}
