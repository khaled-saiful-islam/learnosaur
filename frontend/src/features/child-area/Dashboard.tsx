import { api } from "../../api/client";
import { useRefreshMe, type Child } from "../../api/me";
import { useGuarded } from "../../api/useGuarded";
import { useSave } from "../../api/useSave";
import { Avatar } from "../../ui/art/Avatar";
import { Fronds } from "../../ui/art/Frond";
import { Nest } from "../../ui/art/Nest";
import { Scenery } from "../../ui/art/Scenery";
import { Button } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Failed, Waiting } from "../../ui/Moments";
import { Notice } from "../../ui/Notice";
import { PageHeading } from "../../ui/Page";
import { Nickname } from "../children/ChildNest";
import { isLongName } from "../children/isLongName";
import { ForParents } from "./ChildPage";

type Home = Pick<Child, "nickname" | "avatar"> & { games: [] };

/** A child's own valley. Their games will stand here as eggs. */
export function Dashboard() {
  const { data: home, problem, tryAgain } = useGuarded<Home>("/api/child/home");
  if (problem) return <Failed problem={problem.message} tryAgain={tryAgain} />;
  if (!home) return <Waiting />;
  const { nickname, avatar } = home;
  return (
    <main className="flex min-h-dvh flex-col overflow-x-clip bg-hill">
      <div className="relative isolate flex min-h-[clamp(380px,50vh,520px)] flex-col overflow-clip bg-sky pb-[clamp(34px,6vw,80px)]">
        <Scenery place="valley" />
        <header className="gutter flex flex-wrap items-center justify-between gap-3 py-3.5">
          <ChangePlayer />
          <ForParents />
        </header>
        <div className="gutter lg:w-[50%]">
          <PageHeading tab="My games" size={isLongName(nickname) ? "large" : "huge"}>
            Hi <Nickname>{nickname}</Nickname>!
          </PageHeading>
        </div>
        <div className="mt-auto mr-[max(20px,8vw)] ml-auto h-[clamp(170px,24vw,300px)] w-[clamp(200px,32vw,350px)] translate-y-[clamp(20px,3.6vw,48px)] pt-3">
          <Avatar name={avatar} />
        </div>
      </div>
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
    </main>
  );
}

function ChangePlayer() {
  const refresh = useRefreshMe();
  const { problem, save } = useSave();
  const leave = () =>
    save(async () => {
      await api("/api/child-session", { method: "DELETE" });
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
