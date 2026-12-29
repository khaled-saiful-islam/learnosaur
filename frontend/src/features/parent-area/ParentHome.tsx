import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { api } from "../../api/client";
import { newId } from "../../api/newId";
import { tellOtherTabs } from "../../api/otherTabs";
import { useSave } from "../../api/useSave";
import { useBusy } from "../../ui/Busy";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Logo } from "../../ui/Logo";
import { Notice } from "../../ui/Notice";
import { currentStep, goAcross, goTo, onMove } from "../../ui/route";
import { StartWithReadyMade } from "../bank/BankSign";
import { useChanges } from "../changing/Changes";
import { AddChild, NestIsReady } from "../children/AddChild";
import type { ChildAnswers } from "../children/ChildForm";
import { ChildPanel } from "../children/ChildPanel";
import { useChildren, type FamilyChild } from "../children/useChildren";
import { FlyingEgg } from "../games/dragging/FlyingEgg";
import { NestBar } from "../games/dragging/NestBar";
import { WAITING } from "../games/dragging/places";
import { useEggDrag } from "../games/dragging/useEggDrag";
import { countGames, useGames, type ParentsGame } from "../games/games";
import { QuestionBelow } from "../games/Share";
import { MakeEgg, MakeForThisChild } from "../making/MakeEgg";
import { MOST_CHILDREN, Nests } from "./Nests";
import { nestsWith } from "./nestsWith";
import { NestShelf, WaitingShelf } from "./NestShelf";
import { ParentSky } from "./ParentSky";
import { useMoves } from "./useMoves";
import { YourAccount } from "./YourAccount";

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
          onGames={games.replace}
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
      {/* On a small screen the news lies at the bottom. There's room for it below the last button. */}
      <Land ground="soil" className="flex-1 pt-3 pb-14 max-lg:pb-40">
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
  /** They've changed here. */ onGames: (games: ParentsGame[]) => void;
  /** What to show if they didn't come */ noGames: ReactNode;
};

function Family(props: FamilyProps) {
  const { family, reload, reloadGames, onGames, noGames } = props;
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

  const newest = useRef(props.games);
  useEffect(() => {
    newest.current = props.games;
  }, [props.games]);
  const moves = useMoves({
    family,
    games: props.games ?? [],
    onSaved: ({ id, shared_with }) => {
      const now = newest.current ?? [];
      onGames(now.map((game) => (game.id === id ? { ...game, shared_with } : game)));
    },
  });
  const { busy } = useBusy();
  const { carried, flight, hold } = useEggDrag({
    family,
    isBusy: busy,
    onLift: moves.forgetNews,
    onDrop: moves.drop,
  });
  const { games } = moves;
  const gamesOf = ({ id }: FamilyChild) =>
    games.filter(({ shared_with }) => shared_with.includes(id));
  const waiting = games.filter(({ shared_with }) => shared_with.length === 0);
  const shelves = { family, carried, hold, moves };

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
        isLow={!first}
        header={
          <>
            <Logo />
            {!first && <ChildrensArea />}
          </>
        }
      >
        <Nests
          {...{ family, gamesOf, open, carried }}
          draft={draft || null}
          onOpen={(child) => {
            if (child !== open || !arriving) setView(nestOf(child));
          }}
          onOpenEmpty={() => {
            if (open) setView(newNest());
            else if (!arriving) setView({ ...view, chosen: "new" });
          }}
          arrived={moves.arrived}
          // Whatever happens to it is said on the first shelf: that one is right below.
          hold={(game, nest) => hold(game, { shelf: WAITING, nest })}
        >
          {family[0] && (
            <MakeEgg
              childId={(open ?? family[0]).id}
              family={family}
              onReady={() => void reloadGames()}
            />
          )}
        </Nests>
      </ParentSky>
      {noGames}
      {games.length > 0 && <WaitingShelf {...shelves} games={waiting} childId={open?.id} />}
      {props.games?.length === 0 && open && <StartWithReadyMade childId={open.id} />}
      <Land className="pt-3 pb-[clamp(64px,8vw,110px)]">
        <p
          role="status"
          data-news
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
            count={props.games && countGames(gamesOf(open).length)}
            games={
              games.length > 0 && <NestShelf {...shelves} child={open} games={gamesOf(open)} />
            }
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
      {carried?.isHeld && carried.needsBar && (
        <NestBar family={family} places={carried.places} over={carried.over} />
      )}
      {moves.asking && (
        <QuestionBelow
          asking={moves.asking}
          problem={moves.problem}
          family={family}
          goAhead={moves.goAhead}
          cancel={moves.cancel}
        />
      )}
      {carried && <FlyingEgg {...carried} style={flight.style} />}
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
        <div className="max-lg:order-last max-lg:basis-full lg:col-span-full lg:row-start-2 lg:justify-self-end">
          <Notice>{problem.message}</Notice>
        </div>
      )}
      <Button
        className="lg:col-start-3 lg:row-start-1 lg:justify-self-end"
        onClick={() => void handOver()}
      >
        Children's area
      </Button>
    </>
  );
}
