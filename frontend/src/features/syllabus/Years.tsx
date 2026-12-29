import { goAcross, Link } from "../../ui/route";
import type { FamilyChild } from "../children/useChildren";
import { YEARS } from "../children/years";
import type { Subject } from "../games/content";
import { syllabusOf } from "./address";

/** One of the views of this page */
export const VIEW =
  "cut cast grid min-h-[48px] min-w-[48px] place-content-center bg-shell font-display text-[1.375rem] hover:bg-pink aria-[current]:bg-yolk aria-[current]:shadow-[inset_0_0_0_4px_var(--color-ink)]";

type YearsProps = { child: FamilyChild; subject: Subject; year: number };

/** Look at another year. Each one has its own address, but Back always leaves the page. */
export const Years = ({ child, subject, year }: YearsProps) => (
  <nav aria-label="Years" className="gutter mt-4">
    <ul className="flex flex-wrap items-center justify-center gap-2 max-sm:gap-1.5">
      <li aria-hidden="true" className="mr-1 font-display text-[1.3125rem] max-sm:hidden">
        Year
      </li>
      {YEARS.map((each) => (
        <li key={each}>
          <Link
            to={syllabusOf(child.id, subject, each === child.year ? undefined : each)}
            go={goAcross}
            aria-label={`Year ${String(each)}`}
            aria-current={each === year ? "page" : undefined}
            className={`${VIEW} px-2`}
          >
            {each}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
