import { useRef, useState } from "react";
import { api } from "../../api/client";
import { tellOtherTabs } from "../../api/otherTabs";
import { useRefreshMe } from "../../api/me";
import { useGuarded } from "../../api/useGuarded";
import { useSave } from "../../api/useSave";
import { Avatar } from "../../ui/art/Avatar";
import { Fronds } from "../../ui/art/Frond";
import { Nest } from "../../ui/art/Nest";
import { Scenery } from "../../ui/art/Scenery";
import { Star } from "../../ui/art/Stars";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Failed, Waiting } from "../../ui/Moments";
import { Notice } from "../../ui/Notice";
import { PageHeading } from "../../ui/Page";
import { goTo } from "../../ui/route";
import { prefersStillness } from "../../ui/stillness";
import { Nickname } from "../children/ChildNest";
import { isLongName } from "../children/isLongName";
import { useWhenSaved } from "../games/useWhenSaved";
import { ForParents } from "./ForParents";
import type { ChildsGame, ChildsHome } from "./childsGames";
import { PLAYING, type LastGame } from "./ChildsPlace";
import { Shelves } from "./Shelves";

/** A child's own valley. Their games stand here as eggs. */
type DashboardProps = { last: LastGame | null; onOpen: (game: LastGame) => void };

export function Dashboard({ last, onOpen }: DashboardProps) {
  const { data: home, problem, tryAgain, reload } = useGuarded<ChildsHome>("/api/child/home");
  useWhenSaved(() => void reload({ quietly: true }));
  const dinosaur = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  if (problem) return <Failed problem={problem.message} tryAgain={tryAgain} />;
  if (!home) return <Waiting />;
  const { nickname, avatar, games } = home;
  const stars = games.reduce((sum, { best_stars }) => sum + (best_stars ?? 0), 0);

  const isGone = last !== null && !games.some(({ id }) => id === last.id);

  async function choose({ id, title }: ChildsGame, egg: HTMLElement) {
    if (chosen) return;
    setChosen(id);
    onOpen({ id, title });
    if (dinosaur.current && !prefersStillness()) await hop(dinosaur.current, egg);
    // They may have left while it hopped.
    if (dinosaur.current) goTo(`${PLAYING}#${id}`);
  }

  return (
    <main className="isolate flex min-h-dvh flex-col overflow-x-clip bg-hill">
      {/* The hills grow with the width, so on a wide screen the volcano needs more height. */}
      <div className="relative flex min-h-[max(clamp(380px,50vh,520px),min(31.5vw,60vh))] flex-col pb-[clamp(34px,6vw,80px)]">
        {/* Clipped by itself, so the dinosaur can hop out of the picture. */}
        <div className="absolute inset-0 isolate -z-10 overflow-clip bg-sky">
          <Scenery place="valley" />
        </div>
        <header className="gutter flex flex-wrap items-center justify-between gap-3 py-3.5">
          <ChangePlayer />
          <ForParents />
        </header>
        <div className="gutter lg:w-[50%]">
          <PageHeading tab="My games" size={isLongName(nickname) ? "large" : "huge"}>
            Hi <Nickname>{nickname}</Nickname>!
          </PageHeading>
          {isGone && (
            <p
              role="status"
              className="cut my-2 w-fit bg-shell px-5 py-3 text-lg font-bold wrap-anywhere"
            >
              {last.title
                ? `${last.title} isn't in your nest any more. You can ask your parent for it.`
                : "That game isn't in your nest."}
            </p>
          )}
          {games.length > 0 && <p className="mt-1 text-xl">Tap an egg to play.</p>}
          {stars > 0 && (
            <p className="mt-2 inline-flex items-center gap-2 rounded-3xl bg-ink py-1.5 pr-4 pl-3 text-lg font-bold text-shell">
              <span className="w-7">
                <Star on />
              </span>
              {stars} star{stars > 1 && "s"}
            </p>
          )}
        </div>
        <div
          ref={dinosaur}
          className="relative z-10 mt-auto mr-[max(20px,8vw)] ml-auto h-[clamp(170px,24vw,max(300px,16vw))] w-[clamp(200px,32vw,max(350px,19vw))] translate-y-[clamp(20px,3.6vw,48px)] pt-3"
        >
          <Avatar name={avatar} />
        </div>
      </div>
      {games.length > 0 ? (
        <Shelves games={games} chosen={chosen} onChoose={(...it) => void choose(...it)} />
      ) : (
        <NoGames />
      )}
    </main>
  );
}

/** The child's own dinosaur jumps onto the egg they tapped. */
async function hop(dinosaur: HTMLElement, egg: HTMLElement) {
  const from = dinosaur.getBoundingClientRect();
  const to = egg.getBoundingClientRect();
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top - from.bottom + to.height * 0.12;
  const top = `translate(${String(x / 2)}px, ${String(Math.min(0, y) - 90)}px)`;
  const landing = { transform: `translate(${String(x)}px, ${String(y)}px)` };
  const steps = [
    { transform: "none" },
    { transform: `${top} rotate(${x > 0 ? "8" : "-8"}deg)`, offset: 0.5 },
    landing,
  ];
  const timing = { duration: 620, easing: "cubic-bezier(.4,0,.4,1)", fill: "forwards" } as const;
  await dinosaur.animate(steps, timing).finished;
}

const NoGames = () => (
  <Land ground="hill" className="grid flex-1 content-center pt-3 pb-14">
    <div className="absolute inset-x-[5vw] bottom-0">
      <Fronds />
    </div>
    <div className="grid justify-items-center gap-5 text-center">
      <div className="w-[min(60vw,280px)] pt-3">
        <Nest wide>{null}</Nest>
      </div>
      <p className="max-w-[24ch] text-xl font-bold">
        No games yet. Your parent can make one for you.
      </p>
    </div>
  </Land>
);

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
