import { useRef, useState } from "react";
import { api } from "../../api/client";
import { tellOtherTabs } from "../../api/otherTabs";
import { useRefreshMe } from "../../api/me";
import { useGuarded } from "../../api/useGuarded";
import { useSave } from "../../api/useSave";
import { Avatar } from "../../ui/art/Avatar";
import { GameEgg } from "../../ui/art/GameEgg";
import { Star } from "../../ui/art/Stars";
import { FrontLand, Valley } from "../../ui/art/Valley";
import { Button } from "../../ui/Button";
import { Failed, Waiting } from "../../ui/Moments";
import { Notice } from "../../ui/Notice";
import { PageHeading } from "../../ui/Page";
import { goTo } from "../../ui/route";
import { prefersStillness } from "../../ui/stillness";
import { Nickname } from "../children/ChildNest";
import { isLongName } from "../children/isLongName";
import { useWhenSaved } from "../games/useWhenSaved";
import { ForParents } from "./ForParents";
import { countStars, hatchedOf, nextOf, type ChildsGame, type ChildsHome } from "./childsGames";
import { PLAYING, type LastGame } from "./ChildsPlace";
import type { EggHandlers } from "./GameOnEgg";
import { hop } from "./hop";
import { NextGame, NoGames } from "./NextGame";
import { Path } from "./Path";
import { useLooks } from "./useLooks";
import "./valley.css";

type DashboardProps = { last: LastGame | null; onOpen: (game: LastGame) => void };

/**
 * A child's own valley: one picture that fills the screen. Their dinosaur stands beside the next
 * game, the others lie along a path, and what they've finished lives on the far hill.
 */
export function Dashboard({ last, onOpen }: DashboardProps) {
  const { data: home, problem, tryAgain, reload } = useGuarded<ChildsHome>("/api/child/home");
  useWhenSaved(() => void reload({ quietly: true }));
  const dinosaur = useRef<HTMLDivElement>(null);
  const { looks, lookAt } = useLooks(dinosaur);
  const [chosen, setChosen] = useState<string | null>(null);
  if (problem) return <Failed problem={problem.message} tryAgain={tryAgain} />;
  if (!home) return <Waiting />;
  const { nickname, avatar, games } = home;

  async function choose({ id, title }: ChildsGame, egg: HTMLElement) {
    if (chosen) return;
    setChosen(id);
    onOpen({ id, title });
    if (dinosaur.current && !prefersStillness()) await hop(dinosaur.current, egg);
    // They may have left while it hopped.
    if (dinosaur.current) goTo(`${PLAYING}#${id}`);
  }

  const next = nextOf(games);
  const others = games.filter((game) => game !== next);
  const handlers: EggHandlers = {
    chosen,
    onChoose: (...it) => void choose(...it),
    onPoint: lookAt,
  };
  return (
    <main
      data-path={others.length > 0}
      className="valley-page isolate flex min-h-dvh flex-col overflow-clip bg-sky"
    >
      <header className="gutter flex flex-wrap items-center justify-between gap-3 py-3.5">
        <ChangePlayer />
        <ForParents />
      </header>
      <div className="gutter valley-hello">
        <PageHeading tab="My games" size={isLongName(nickname) ? "large" : "huge"}>
          Hi <Nickname>{nickname}</Nickname>!
        </PageHeading>
        <Gone last={last} games={games} />
        {games.length > 0 && (
          <div className="valley-about">
            <p className="text-xl">Tap an egg to play.</p>
            <Earned games={games} />
          </div>
        )}
      </div>
      <div className="gutter valley-stage">
        <div className="valley-land relative">
          <Valley babies={hatchedOf(games).length} />
        </div>
        <div
          ref={dinosaur}
          data-testid="dinosaur"
          data-looks={looks ? true : undefined}
          style={looks ?? undefined}
          className="valley-dinosaur pointer-events-none relative z-10"
        >
          <Avatar name={avatar} />
        </div>
        {next ? <NextGame game={next} {...handlers} /> : <NoGames />}
      </div>
      {others.length > 0 ? (
        <Path games={others} startAt={last?.id} {...handlers} />
      ) : (
        <div className="valley-front relative isolate bg-land">
          <FrontLand ferns />
        </div>
      )}
    </main>
  );
}

/** The game they tried to open isn't theirs any more. */
function Gone({ last, games }: { last: LastGame | null; games: ChildsGame[] }) {
  if (!last || games.some(({ id }) => id === last.id)) return null;
  return (
    <p
      role="status"
      data-news
      className="cut my-2 w-fit bg-shell px-5 py-3 text-lg font-bold wrap-anywhere"
    >
      {last.title
        ? `${last.title} isn't in your nest any more. You can ask your parent for it.`
        : "That game isn't in your nest."}
    </p>
  );
}

/** All their stars, and how many eggs have hatched. Nobody is told they have none. */
function Earned({ games }: { games: ChildsGame[] }) {
  const stars = countStars(games);
  const [first, ...more] = hatchedOf(games);
  if (stars === 0) return null;
  const look = "cut inline-flex items-center gap-2 bg-ink py-1.5 pr-4 pl-3 text-lg font-bold";
  return (
    <div className="flex flex-wrap gap-2 text-shell">
      <p className={look}>
        <span className="w-[calc(28px*var(--big))]">
          <Star on />
        </span>
        {stars} <span className="valley-word">star{stars > 1 && "s"}</span>
      </p>
      {first && (
        <p className={look}>
          <span className="w-[calc(24px*var(--big))]">
            <GameEgg subject={first.subject} level="easy" state="hatched" />
          </span>
          {more.length + 1} <span className="valley-word">hatched</span>
        </p>
      )}
    </div>
  );
}

function ChangePlayer() {
  const refresh = useRefreshMe();
  const { problem, save } = useSave();
  const leave = () =>
    save(async () => {
      await api("/api/child-session", { method: "DELETE" });
      tellOtherTabs();
      await refresh();
    });
  return (
    <>
      <Button look="child" onClick={() => void leave()}>
        Change player
      </Button>
      {problem && (
        <div className="max-lg:order-last max-lg:basis-full">
          <Notice>{problem.message}</Notice>
        </div>
      )}
    </>
  );
}
