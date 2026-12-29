import type { FamilyChild } from "../children/useChildren";
import type { Subject } from "../games/content";
import { SUBJECTS } from "../games/games";
import { syllabusOf } from "./address";
import { Strip, Way } from "./Strip";

type SubjectsProps = {
  child: FamilyChild;
  /** Every subject there is to look at */ all: Subject[];
  subject: Subject;
  year: number;
};

/** Look at another subject, in the same year. It's only there if there is another one. */
export function Subjects({ child, all, subject, year }: SubjectsProps) {
  if (all.every((each) => each === subject)) return null;
  return (
    <Strip label="Subjects">
      {all.map((each) => (
        <Way
          key={each}
          to={syllabusOf(child.id, each, year === child.year ? undefined : year)}
          isHere={each === subject}
        >
          <span className="px-2.5">{SUBJECTS[each]}</span>
        </Way>
      ))}
    </Strip>
  );
}
