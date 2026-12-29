import { Nest } from "../../ui/art/Nest";
import { Button, LOOKS } from "../../ui/Button";
import { goTo, Link } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import { makeFor } from "../making/address";
import { startAbout } from "../making/draft";
import type { Search } from "./bank";

type NothingFoundProps = {
  search: Search;
  child: FamilyChild | undefined;
  family: FamilyChild[];
  onShowAll: () => void;
};

/** An empty nest, and what to do now: look at everything, or make the game that isn't there. */
export function NothingFound({ search, child, family, onShowAll }: NothingFoundProps) {
  const { year, subject, level, words } = search;
  const hasChosen = Boolean(subject ?? level) || words !== "";
  return (
    <section
      aria-labelledby="nothing"
      className="grid items-center gap-x-10 gap-y-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)]"
    >
      <span className="w-[calc(190px*var(--big))] max-w-full">
        <Nest>
          <span className="block h-[calc(26px*var(--big))]" />
        </Nest>
      </span>
      <div className="grid justify-items-start gap-4">
        <h2 id="nothing" className="text-[clamp(1.625rem,3vw,2.25rem)]">
          {hasChosen
            ? `Nothing like that for Year ${String(year)}`
            : `No Year ${String(year)} games yet`}
        </h2>
        {hasChosen && <p>Try another word or another year, or look at all of them.</p>}
        <div className="flex flex-wrap gap-3">
          {hasChosen && <Button onClick={onShowAll}>Show every Year {year} game</Button>}
          {child && words && (
            <Button
              className="wrap-anywhere"
              onClick={() => {
                startAbout({ words, subject, level }, child, family);
                goTo(makeFor(child.id));
              }}
            >
              Make a game about “{words}”
            </Button>
          )}
          {child && !words && <MakeOne child={child} />}
        </div>
      </div>
    </section>
  );
}

export const MakeOne = ({ child }: { child: FamilyChild }) => (
  <Link to={makeFor(child.id)} className={`${LOOKS.light} inline-flex items-center`}>
    <span>
      Make a game for <Nickname>{child.nickname}</Nickname>
    </span>
  </Link>
);
