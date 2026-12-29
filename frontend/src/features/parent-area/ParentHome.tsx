import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { api } from "../../api/client";
import { newId } from "../../api/newId";
import { tellOtherTabs } from "../../api/otherTabs";
import { useSave } from "../../api/useSave";
import { GameEgg } from "../../ui/art/GameEgg";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { Notice } from "../../ui/Notice";
import { currentStep, goAcross, goTo, onMove } from "../../ui/route";
import { useChanges } from "../changing/Changes";
import { AddChild, NestIsReady } from "../children/AddChild";
import type { ChildAnswers } from "../children/ChildForm";
import { ChildNest, Nickname } from "../children/ChildNest";
import { ChildPanel } from "../children/ChildPanel";
import { useChildren, type FamilyChild } from "../children/useChildren";
import { countGames, useGames, type ParentsGame } from "../games/games";
import { Eggs } from "../games/EggLink";
import { MakeEgg, MakeForThisChild } from "../making/MakeEgg";
import { nestsWith } from "./nestsWith";
import { ParentSky } from "./ParentSky";
import { YourAccount } from "./YourAccount";

const MOST_CHILDREN = 2;
const NOBODY_YET = { nickname: "", avatar: null, year: null };

/** The parent's first screen: a nest for each child, and below them whatever is open. */
export function ParentHome() {
  const { data: children, problem, tryAgain, reload } = useChildren();
  const games = useGames();
  // Wait for both, or the games would push everything below them down when they come.
  const isReady = children && (games.data ?? games.problem);
  return (
    <main className="flex min-h-dvh flex-col">
      {isReady && (
        <Family
          key="family"
          family={children}
          // Deleting a child also takes the games out of their nest.
          reload={async () => {
            await Promise.all([reload(), games.reload({ quietly: true })]);
          }}
          reloadGames={() => games.reload({ quietly: true })}
          games={games.data}
          noGames={
            games.problem && (
              <NoGames problem={games.problem.message} tryAgain={() => void games.reload()} />
            )
          }
        />
      )}
      {!isReady && (
        <ParentSky title="Your nests" tab="Home" header={<Logo />}>
          {problem ? (
            <div className="grid justify-items-center gap-5 pt-6 pb-24">
              <Notice>{problem.message}</Notice>
              <Button look="main" onClick={tryAgain}>
                Try again
              </Button>
            </div>
          ) : (
            <p role="status" className="animate-late pt-6 pb-48 text-center">
              Opening…
            </p>
          )}
        </ParentSky>
      )}
      <Land ground="soil" className="flex-1 pt-3 pb-14">
        {/* Not while the nests are on their way: they'd push these buttons from under a finger. */}
        {(isReady ?? problem) && <YourAccount />}
      </Land>
    </main>
  );
}

type View = {
  /** The nest that's open. A new child's nest already has the ID that child will get. */
  at: string;
  /** What the parent chose. Before that, the first nest is open. */
  chosen: "child" | "new" | null;
  /** What they've changed there but not saved, so the nest can show it. */
  draft: ChildAnswers | null;
  message: ReactNode;
};
const nestOf = ({ id }: FamilyChild): View => ({
  at: id,
  chosen: "child",
  draft: null,
  message: null,
});
/** The page's address says which nest was open, for whoever comes back or loads the page again. */
const asTheyLeftIt = (family: FamilyChild[]): View => {
  const child = family.find(({ id }) => id === currentStep());
  return { ...(child ? nestOf(child) : newNest()), chosen: null };
};
const newNest = (): View => ({ at: newId(), chosen: "new", draft: null, message: null });

const GONE = "That nest was deleted somewhere else.";
const FULL = "Two children is the most, and the second nest was filled somewhere else.";

/**
 * Which nest is open, and whether the parent should hear why. The family can change without them:
 * on another device, or because a save worked but its reply was lost.
 */
function findOpen(family: FamilyChild[], { at, chosen }: View) {
  const child = family.find(({ id }) => id === at);
  if (child) {
    return { open: child, surprise: chosen === "new" && <NestIsReady nickname={child.nickname} /> };
  }
  if (family.length === 0) return { open: undefined, surprise: chosen === "child" && GONE };
  if (chosen !== "new") return { open: family[0], surprise: chosen === "child" && GONE };
  if (family.length < MOST_CHILDREN) return { open: undefined, surprise: null };
  return { open: family[0], surprise: FULL };
}

type FamilyProps = {
  family: FamilyChild[];
  reload: () => Promise<void>;
  reloadGames: () => Promise<void>;
  games: ParentsGame[] | null;
  /** What to show if they didn't come */ noGames: ReactNode;
};

function Family({ family, reload, reloadGames, games, noGames }: FamilyProps) {
  const [view, setView] = useState(() => asTheyLeftIt(family));
  const first = family.length === 0;
  const { open, surprise } = findOpen(family, view);
  const kind = open ? "child" : "new";
  const openAt = open?.id ?? view.at;
  const arriving = view.chosen !== null && view.at === openAt;
  const address = nestsWith(open?.id);
  useEffect(() => {
    // Without a new step in the browser's history: Back leaves the page, whatever was open.
    goAcross(address);
  }, [address]);
  const draft = arriving && view.chosen === kind && view.draft;

  const { news, deleted } = useDeleted();
  // Until they open another nest, or change something here.
  const isGone = deleted !== null && view.chosen === null;

  const gamesOf = ({ id }: FamilyChild) =>
    (games ?? []).filter(({ shared_with }) => shared_with.includes(id));
  const waiting = (games ?? []).filter(({ shared_with }) => shared_with.length === 0);

  const preview = (answers: ChildAnswers) => {
    setView({ at: openAt, chosen: kind, draft: answers, message: null });
  };
  async function saved(message: ReactNode, next: View) {
    await reload();
    setView({ ...next, message });
  }

  return (
    <>
      <ParentSky
        title={first ? "Who's going to play?" : "What will they play next?"}
        tab="Home"
        sun={first}
        header={
          <>
            <Logo />
            {!first && <ChildrensArea />}
          </>
        }
      >
        {/* The egg stands between the nests where there's room. In rem, so large text counts too. */}
        <div className="@container">
          <div
            className={`mx-auto mt-4 grid max-w-[calc(var(--page)*0.875)] items-end justify-items-center gap-x-2.5 gap-y-3 px-4 ${first ? "" : "nests @[46rem]:grid-cols-[1fr_auto_1fr] @[46rem]:gap-x-5"}`}
          >
            {family[0] && (
              <div className="col-span-full flex w-full justify-center @[46rem]:order-2 @[46rem]:col-span-1 @[46rem]:mb-[clamp(20px,5vw,72px)]">
                <MakeEgg
                  childId={(open ?? family[0]).id}
                  family={family}
                  onReady={() => void reloadGames()}
                />
              </div>
            )}
            {family.map((child, i) => (
              <ChildNest
                key={child.id}
                className={i === 0 ? "@[46rem]:order-1" : "@[46rem]:order-3"}
                {...child}
                {...(child === open && draft)}
                eggs={gamesOf(child).map((game) => (
                  <GameEgg key={game.id} {...game} />
                ))}
                open={child === open}
                onOpen={() => {
                  if (child !== open || !arriving) setView(nestOf(child));
                }}
              />
            ))}
            {family.length < MOST_CHILDREN && (
              <ChildNest
                className="@[46rem]:order-3"
                {...NOBODY_YET}
                {...(!open && draft)}
                open={!open}
                onOpen={() => {
                  if (open) setView(newNest());
                  else if (!arriving) setView({ ...view, chosen: "new" });
                }}
              />
            )}
          </div>
        </div>
      </ParentSky>
      {noGames}
      {waiting.length > 0 && (
        <Land ground="hill" className="pt-3 pb-[clamp(64px,8vw,110px)]">
          <section aria-labelledby="waiting">
            <h2 id="waiting" className="text-[clamp(1.625rem,3vw,2.25rem)]">
              Waiting for a nest
            </h2>
            <p className="mt-2">
              Only you can see these. Tap an egg to play it, look inside, or put it in a nest.
            </p>
            <Eggs games={waiting} />
          </section>
        </Land>
      )}
      <Land className="pt-3 pb-[clamp(64px,8vw,110px)]">
        <p
          role="status"
          ref={news}
          tabIndex={-1}
          className="cut w-fit scroll-mb-6 bg-mint font-bold text-ink outline-none wrap-anywhere not-empty:mb-5 not-empty:px-5 not-empty:py-3"
        >
          {isGone ? `${deleted} is deleted.` : (view.message ?? surprise)}
        </p>
        {open ? (
          <ChildPanel
            key={open.id}
            child={open}
            makeGame={<MakeForThisChild child={open} family={family} />}
            count={games && countGames(gamesOf(open).length)}
            games={games && games.length > 0 && <InTheNest child={open} games={gamesOf(open)} />}
            arriving={arriving}
            onTurn={() => {
              setView(nestOf(open));
            }}
            onPreview={preview}
            onSaved={(message) => saved(message, nestOf(open))}
            onDeleted={(message) => {
              const other = family.find((child) => child !== open);
              return saved(message, other ? nestOf(other) : newNest());
            }}
          />
        ) : (
          <AddChild
            id={view.at}
            first={first}
            arriving={arriving && !view.draft}
            onPreview={preview}
            onSaved={(message) => saved(message, { ...view, chosen: "child", draft: null })}
            onCancel={() => {
              if (family[0]) setView(nestOf(family[0]));
            }}
          />
        )}
      </Land>
    </>
  );
}

/** A game was deleted on its own page, and then they came here. Say so once. */
function useDeleted() {
  const { deleted, forgetDeleted } = useChanges();
  const news = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (deleted !== null) news.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when they arrive
  }, []);
  const moved = useEffectEvent(() => {
    if (window.location.pathname !== nestsWith()) forgetDeleted();
  });
  useEffect(
    () =>
      onMove(() => {
        moved();
      }),
    [],
  );
  return { news, deleted };
}

const InTheNest = ({ child, games }: { child: FamilyChild; games: ParentsGame[] }) => (
  <section aria-labelledby="in-the-nest" className="mt-9">
    <h3 id="in-the-nest" className="font-display text-2xl leading-tight">
      In <Nickname>{child.nickname}</Nickname>'s nest
    </h3>
    {games.length > 0 ? (
      <Eggs games={games} />
    ) : (
      <p className="mt-2">No games in this nest yet. Tap an egg that's waiting to put it in.</p>
    )}
  </section>
);

/** The children can still be looked after. */
const NoGames = ({ problem, tryAgain }: { problem: string; tryAgain: () => void }) => (
  <Land ground="hill" className="pt-3 pb-[clamp(64px,8vw,110px)]">
    <section aria-label="Your games" className="grid justify-items-start gap-4">
      <Notice>{problem}</Notice>
      <Button onClick={tryAgain}>Try again</Button>
    </section>
  </Land>
);

/** Hand the device to the children. The parent area then needs the password again (ACC-10). */
function ChildrensArea() {
  const { problem, save } = useSave();
  const handOver = () =>
    save(async () => {
      await api("/api/auth/sign-out", { method: "POST" });
      tellOtherTabs();
      goTo("/play");
    });
  return (
    <>
      {problem && (
        <div className="max-lg:order-last max-lg:basis-full">
          <Notice>{problem.message}</Notice>
        </div>
      )}
      <Button onClick={() => void handOver()}>Children's area</Button>
    </>
  );
}
