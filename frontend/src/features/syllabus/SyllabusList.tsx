import { useState } from "react";
import { Fossil } from "../../ui/art/Fossils";
import { Button } from "../../ui/Button";
import { KeepsPlace } from "../../ui/KeepsPlace";
import { Land } from "../../ui/Land";
import { Notice } from "../../ui/Notice";
import { useGoOnFrom } from "../../ui/useGoOnFrom";
import { useMarks, useProgressHere } from "../progress/marks";
import type { ComingBack } from "./comeBackTo";
import { usePicking } from "./picking";
import type { Syllabus, useSyllabus } from "./syllabus";
import { Topics } from "./Topics";

/** The ground, with a low edge: the words above it are close. */
const GROUND = "flex-1 [&>[data-edge]]:h-[clamp(20px,2.6vw,56px)]";

type SyllabusListProps = {
  list: ReturnType<typeof useSyllabus>;
  /** The goal they've just been away from. It's open where it was. */ goal?: ComingBack | null;
};

/** Every topic, and the goals of the one that's open. Or why the list isn't there. */
export function SyllabusList({ list, goal = null }: SyllabusListProps) {
  const { data, problem, tryAgain } = list;
  // The button goes while we ask again. Then go on from the list, or from the button.
  const [asked, setAsked] = useState(false);
  const button = useGoOnFrom<HTMLButtonElement>(asked && problem !== null);
  if (data) return <ReadyList list={data} asked={asked} goal={goal} />;
  return (
    <Land className={`${GROUND} pt-10 pb-24`}>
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

type ReadyListProps = { list: Syllabus; asked: boolean; goal: ComingBack | null };

function ReadyList({ list, asked, goal }: ReadyListProps) {
  const { areas, year } = list;
  // The ground of the bar below rises over the end of this page.
  const room = usePicking() ? "pb-[clamp(56px,8vw,112px)]" : "pb-8";
  // When a parent comes back to this page, there may be newer ones.
  const marks = useMarks();
  return (
    <KeepsPlace when={marks}>
      <Land className={`${GROUND} pt-3 ${room}`}>
        {areas.length > 0 ? (
          <Topics areas={areas} goal={goal} asked={asked} />
        ) : (
          <p className="py-10 text-center text-lg">Nothing is on the list for Year {year}.</p>
        )}
        <AboutTheList list={list} />
      </Land>
    </KeepsPlace>
  );
}

/** Below everything, for whoever wonders: what the petals and the codes are, and whose words. */
function AboutTheList({ list: { areas, curriculum, edition, notice } }: { list: Syllabus }) {
  const progress = useProgressHere();
  const isGoing = progress && !progress.isMissing;
  const [first] = areas.flatMap(({ topics }) => topics).flatMap(({ objectives }) => objectives);
  return (
    <div className="mt-8 grid gap-x-12 gap-y-2 text-[0.9375rem] text-far lg:grid-cols-2">
      {first && (
        <p>
          {isGoing
            ? "A flower's petals are painted as its topic goes better. "
            : "Each petal is one thing to learn. "}
          The code behind each goal, such as {first.code}, is {curriculum}'s own number, in case you
          want to look it up.
        </p>
      )}
      <div>
        <p>{notice}</p>
        <p>
          {curriculum}, {edition}
        </p>
      </div>
    </div>
  );
}
