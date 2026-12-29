import { Avatar } from "../../ui/art/Avatar";
import { Logo } from "../../ui/Logo";
import { PageHeading } from "../../ui/Page";
import { goAcross, Link } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import { BackToNests } from "../parent-area/BackToNests";
import { bankOf, type Asked } from "./address";
import "./bank.css";
import { Years, YearsSky } from "./Years";

/** Who grows up on the hillside if there's no child yet */
const NOBODYS_DINOSAUR = "bronto";

type BankTopProps = {
  asked: Asked;
  family: FamilyChild[];
  child: FamilyChild | undefined;
  year: number;
};

/** What page this is, for whom, and the six years. */
export const BankTop = ({ asked, family, child, year }: BankTopProps) => (
  <div className="bank-top relative isolate overflow-clip">
    <YearsSky />
    <div className="gutter mx-auto max-w-(--page)">
      {/* On top, because the letters of the title reach a little higher than its line. */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-3.5 pb-1.5">
        <BackToNests {...(child && { to: child.id })} />
        <Logo />
      </header>
      <div className="lg:grid lg:*:col-start-1 lg:*:row-start-1">
        <div className="bank-title grid justify-items-start gap-1 max-lg:pb-2 lg:w-[46%] lg:self-start">
          <PageHeading tab="Games bank" size="row">
            Games bank
          </PageHeading>
          <p>Ready-made games, all checked by us.</p>
          {family.length > 0 && (
            <nav aria-label="For" className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-2">
              <span
                aria-hidden="true"
                data-in-the-sky
                className="font-display text-[1.3125rem] max-sm:hidden"
              >
                For
              </span>
              {family.map((each) => (
                <ForChild
                  key={each.id}
                  child={each}
                  isHere={each === child && each.year === year}
                  to={bankOf({ ...asked, childId: each.id, year: null })}
                />
              ))}
            </nav>
          )}
        </div>
        <div className="-mx-2.5 min-w-0 sm:mx-0 lg:pointer-events-none lg:self-end">
          <Years
            avatar={child?.avatar ?? NOBODYS_DINOSAUR}
            year={year}
            to={(next) =>
              bankOf({
                ...asked,
                childId: child?.id ?? null,
                year: next === child?.year ? null : next,
              })
            }
          />
        </div>
      </div>
    </div>
  </div>
);

type ForChildProps = { child: FamilyChild; isHere: boolean; to: string };

const ForChild = ({ child: { nickname, avatar, year }, isHere, to }: ForChildProps) => (
  <Link
    to={to}
    go={goAcross}
    aria-current={isHere || undefined}
    className="cut cast flex min-h-12 items-center gap-2 bg-shell py-1 pr-3 pl-2 xl:pr-4 xl:pl-2.5 leading-tight font-bold max-sm:gap-1.5 max-sm:text-[0.9375rem] transition-colors duration-150 hover:bg-pink aria-[current]:bg-yolk aria-[current]:shadow-[inset_0_0_0_3px_var(--color-ink)]"
  >
    <span className="h-[1.6rem] w-[2.2rem] shrink-0 xl:h-8 xl:w-11">
      <Avatar name={avatar} />
    </span>
    <span>
      <Nickname>{nickname}</Nickname>, <span className="whitespace-nowrap">Year {year}</span>
    </span>
  </Link>
);
