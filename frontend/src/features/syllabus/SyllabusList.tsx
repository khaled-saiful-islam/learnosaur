import { useState } from "react";
import { Fossil } from "../../ui/art/Fossils";
import { Button } from "../../ui/Button";
import { KeepsPlace } from "../../ui/KeepsPlace";
import { Land } from "../../ui/Land";
import { Notice } from "../../ui/Notice";
import { useGoOnFrom } from "../../ui/useGoOnFrom";
import { useMarks } from "../progress/marks";
import { AreaOfLand, groundOf } from "./AreaOfLand";
import type { Syllabus, useSyllabus } from "./syllabus";
import { useLeads, usePicking } from "./picking";
import { TopicMeadow } from "./TopicMeadow";

/** Every topic as a flower, and below them every line. Or why it isn't there. */
export function SyllabusList({ list }: { list: ReturnType<typeof useSyllabus> }) {
  const { data, problem, tryAgain } = list;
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
  // The ground of the bar below rises over the end of this page.
  const room = usePicking() ? "pb-[clamp(56px,8vw,112px)]" : "pb-14";
  const topicsIn = (some: typeof areas) => some.flatMap(({ topics }) => topics);
  const heading = useGoOnFrom<HTMLHeadingElement>(asked);
  const areThere = useMarks() !== null;
  return (
    <KeepsPlace when={areThere}>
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
      <Land ground={groundOf(areas.length)} className={`flex-1 pt-4 ${room}`}>
        <p className="max-w-[60ch]">{notice}</p>
        <p className="mt-2 text-[0.9375rem]">
          {curriculum}, {edition}
        </p>
      </Land>
    </KeepsPlace>
  );
}

/** Above the first lines, where a parent meets a code and the leaves. */
function HowToRead({ list: { areas, curriculum } }: { list: Syllabus }) {
  const lines = areas.flatMap(({ topics }) => topics).flatMap(({ objectives }) => objectives);
  const [first] = lines;
  const canMake = useLeads() !== null;
  const anyTogether = lines.some(({ practice }) => practice === "together");
  return (
    <div className="mt-3 grid max-w-[62ch] gap-2">
      {canMake && (
        <p className="text-lg font-bold">Tap a line with an egg to make a game for it.</p>
      )}
      {first && (
        <p>
          The code with each line, such as {first.code}, is {curriculum}'s own number for it. You
          only need it if you want to look it up.
        </p>
      )}
      {anyTogether && <p>Two yellow leaves mean a game can't help, so do that one together.</p>}
    </div>
  );
}
