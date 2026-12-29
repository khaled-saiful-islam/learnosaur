import { goAcross, Link } from "../../ui/route";
import type { FamilyChild } from "../children/useChildren";
import type { Subject } from "../games/content";
import { SUBJECTS } from "../games/games";
import { syllabusOf } from "./address";
import { VIEW } from "./Years";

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
    <nav aria-label="Subjects" className="gutter mt-4">
      <ul className="flex flex-wrap items-center justify-center gap-2 max-sm:gap-1.5">
        {all.map((each) => (
          <li key={each}>
            <Link
              to={syllabusOf(child.id, each, year === child.year ? undefined : year)}
              go={goAcross}
              aria-current={each === subject ? "page" : undefined}
              className={`${VIEW} px-4`}
            >
              {SUBJECTS[each]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
