import type { FamilyChild } from "../children/useChildren";
import { YEARS } from "../children/years";
import type { Subject } from "../games/content";
import { syllabusOf } from "./address";
import { Strip, Way } from "./Strip";

type YearsProps = { child: FamilyChild; subject: Subject; year: number };

/** Look at another year. Each one has its own address, but Back always leaves the page. */
export const Years = ({ child, subject, year }: YearsProps) => (
  <Strip label="Years" words="Year">
    {YEARS.map((each) => (
      <Way
        key={each}
        to={syllabusOf(child.id, subject, each === child.year ? undefined : each)}
        isHere={each === year}
        aria-label={`Year ${String(each)}`}
      >
        {each}
      </Way>
    ))}
  </Strip>
);
