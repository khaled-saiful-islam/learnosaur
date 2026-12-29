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
  const { year, words } = search;
  const hasChosen = hasChosenIn(search);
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
        {hasChosen && (
          <p>
            Try another {words ? "word" : "subject, level"} or{words && " another"} year, or look at
            all of them.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {hasChosen && <Button onClick={onShowAll}>Show every Year {year} game</Button>}
          {child && <MakeOne {...{ search, child, family }} />}
        </div>
      </div>
    </section>
  );
}

type MakeOneProps = { search: Search; child: FamilyChild; family: FamilyChild[] };

/** With what they've chosen here. If that's nothing, the page is as they left it. */
export function MakeOne({ search, child, family }: MakeOneProps) {
  const { words } = search;
  const forThem = (
    <span>
      Make a game for <Nickname>{child.nickname}</Nickname>
    </span>
  );
  if (!hasChosenIn(search))
    return (
      <Link to={makeFor(child.id)} className={`${LOOKS.light} inline-flex items-center`}>
        {forThem}
      </Link>
    );
  return (
    <Button
      className="wrap-anywhere"
      onClick={() => {
        startAbout(search, child, family);
        goTo(makeFor(child.id));
      }}
    >
      {words ? `Make a game about “${words}”` : forThem}
    </Button>
  );
}

const hasChosenIn = ({ subject, level, words }: Search) =>
  Boolean(subject ?? level) || words !== "";
