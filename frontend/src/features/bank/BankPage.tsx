import { useEffect, useRef, useState } from "react";
import { useBusy } from "../../ui/Busy";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Failed, Waiting } from "../../ui/Moments";
import { Notice } from "../../ui/Notice";
import { goAcross, useStep } from "../../ui/route";
import { YEARS } from "../children/years";
import { useChildren, type FamilyChild } from "../children/useChildren";
import type { Subject } from "../games/content";
import { FlyingEgg } from "../games/dragging/FlyingEgg";
import { NestBar } from "../games/dragging/NestBar";
import { changeTo } from "../games/dragging/places";
import { useEggDrag, type Drop } from "../games/dragging/useEggDrag";
import { countGames } from "../games/games";
import { QuestionBelow } from "../games/Share";
import { BackToNests } from "../parent-area/BackToNests";
import { useSubjects } from "../syllabus/useSubjects";
import { bankOf, readAddress, type Asked } from "./address";
import { useBankGames, type BankGame, type Search } from "./bank";
import { BankShelves } from "./BankShelves";
import { BankTop } from "./BankTop";
import { Choices } from "./Choices";
import { MakeOne, NothingFound } from "./NothingFound";
import type { ShelfName } from "./shelves";
import { useTaking } from "./useTaking";

/** Ready-made games for every year, for a parent to look through and take (BANK-1 to BANK-6). */
export function BankPage() {
  const asked = readAddress(useStep());
  const family = useChildren();
  const { subjects, isWaiting } = useSubjects();
  if (family.problem)
    return (
      <Failed problem={family.problem.message} tryAgain={family.tryAgain} leave={<BackToNests />} />
    );
  if (!family.data || isWaiting) return <Waiting />;
  const child = family.data.find(({ id }) => id === asked.childId) ?? family.data[0];
  // An old address may ask for a subject that's switched off. There's no button to undo that.
  const isOffered = asked.subject === null || !subjects || subjects.includes(asked.subject);
  return (
    <Bank
      asked={isOffered ? asked : { ...asked, subject: null }}
      family={family.data}
      child={child}
      subjects={subjects ?? []}
    />
  );
}

type BankProps = {
  asked: Asked;
  family: FamilyChild[];
  /** Who they're looking for */ child: FamilyChild | undefined;
  subjects: Subject[];
};
type Fly = Drop["fly"];
type Shown = { games: BankGame[]; search: Search; child: FamilyChild | undefined };

function Bank({ asked, family, child, subjects }: BankProps) {
  const childId = child?.id ?? null;
  const year = asked.year ?? child?.year ?? YEARS[0] ?? 1;
  const search: Search = { ...asked, childId, year };
  const found = useBankGames(search);
  // Until the next answer comes, the last one stays under its own name, so nothing jumps.
  const [shown, setShown] = useState<Shown | null>(null);
  if (found.data && found.data !== shown?.games) setShown({ games: found.data, search, child });

  // They may have gone on to another year when a game they took is saved. Then that year is asked.
  const newest = useRef(found.reload);
  useEffect(() => {
    newest.current = found.reload;
  }, [found.reload]);
  const taking = useTaking(family, () => newest.current({ quietly: true }));
  const [from, setFrom] = useState<ShelfName>("good");
  const { busy } = useBusy();
  const { carried, flight, hold } = useEggDrag({
    family,
    isBusy: busy,
    onLift: taking.forgetNews,
    onDrop: ({ game, from: shelf, place, fly }) => {
      const taken = shown?.games.find(({ id }) => id === game.id);
      if (taken) take(taken, changeTo(place, game, family).put ?? [], shelf as ShelfName, fly);
    },
  });
  const take = (game: BankGame, into: FamilyChild[], shelf: ShelfName, fly?: Fly) => {
    setFrom(shelf);
    void taking.take(game, into, fly);
  };
  const change = (part: Partial<Asked>) => {
    goAcross(bankOf({ ...asked, childId, ...part }));
  };

  if (!shown && !found.problem) return <Waiting />;
  const isOld = !found.data;
  return (
    <main className="flex min-h-dvh flex-col">
      <BankTop {...{ asked, family, child, year }} />
      <section className="on-dark relative -mt-px bg-hill pt-2 pb-[clamp(56px,8vw,96px)] text-shell lg:pb-[calc(50px*var(--big))] lg:[&+section>[data-edge]]:h-[calc(46px*var(--big))]">
        <div className="gutter mx-auto max-w-(--page)">
          <Choices {...asked} subjects={subjects} onChange={change}>
            <p role="status" className={found.problem ? "invisible" : ""}>
              {shown && (shown.games.length === 0 ? "No games" : countGames(shown.games.length))}
            </p>
          </Choices>
        </div>
      </section>
      <Land className="flex-1 pt-3 pb-[clamp(56px,8vw,96px)]">
        {found.problem ? (
          <div className="grid justify-items-start gap-4">
            <Notice>{found.problem.message}</Notice>
            <Button onClick={found.tryAgain}>Try again</Button>
          </div>
        ) : (
          shown && (
            <div
              aria-busy={isOld}
              className={`transition-opacity duration-200 ${isOld ? "opacity-50 delay-200" : ""}`}
            >
              {shown.games.length > 0 ? (
                <BankShelves
                  // Each answer opens its shelves where they were left, or at their beginning.
                  key={bankOf(shown.search)}
                  {...shown}
                  year={shown.search.year}
                  asked={bankOf(shown.search)}
                  {...{ family, carried, hold, taking, from }}
                  onTake={take}
                />
              ) : (
                <NothingFound
                  {...shown}
                  family={family}
                  onShowAll={() => {
                    change({ subject: null, level: null, words: "" });
                  }}
                />
              )}
            </div>
          )
        )}
      </Land>
      {/* Questions, and on a small screen the news, lie at the bottom. The last button isn't under them. */}
      <Land
        ground="soil"
        className={`pt-2 ${taking.asking ? "pb-72" : taking.news ? "pb-9 max-lg:pb-72" : "pb-9 max-lg:pb-36"}`}
      >
        {child && !(shown?.games.length === 0) && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="font-display text-2xl leading-tight">Can't find the right one?</p>
            <MakeOne {...{ search, child, family }} />
          </div>
        )}
      </Land>
      {carried?.isHeld && <NestBar family={family} places={carried.places} over={carried.over} />}
      {taking.asking && <QuestionBelow {...taking} asking={taking.asking} family={family} />}
      {carried && <FlyingEgg {...carried} style={flight.style} />}
    </main>
  );
}
