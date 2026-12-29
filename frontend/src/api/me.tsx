import { createContext, use, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import type { AvatarName } from "../ui/art/Avatar";
import { rise } from "../ui/move";
import { forgetNotesHere } from "./notes";
import { onChangedHands } from "./otherTabs";
import { useLoad } from "./useLoad";

export type Child = { id: string; nickname: string; avatar: AvatarName };

/** Who is using this device. "device" means the family is known, but not who is holding it. */
export type Me = { role: "guest" | "device" | "parent" | "child"; child: Child | null };

type Known = { me: Me; refresh: () => Promise<void>; show: (me: Me) => void };

const MeContext = createContext<Known | null>(null);

type MeProviderProps = {
  children: ReactNode;
  waiting: ReactNode;
  failed: (problem: string, tryAgain: () => void) => ReactNode;
};

/** Ask the server who this is before showing anything, so nobody sees a page that isn't theirs. */
export function MeProvider({ children, waiting, failed }: MeProviderProps) {
  const { data: me, problem, reload, tryAgain, replace } = useLoad<Me>("/api/me");
  // Close first and ask then: the internet may be slow, or gone.
  useEffect(() => onChangedHands(tryAgain), [tryAgain]);
  const isNobody = me?.role === "guest";
  useEffect(() => {
    if (isNobody) forgetNotesHere();
  }, [isNobody]);
  useRiseFor(me);
  if (problem) return failed(problem.message, tryAgain);
  if (!me) return waiting;
  return <MeContext value={{ me, refresh: reload, show: replace }}>{children}</MeContext>;
}

/** Somebody else is using the device now, so another page is there. It rises. */
function useRiseFor(me: Me | null) {
  const who = me && `${me.role} ${me.child?.id ?? ""}`;
  const before = useRef(who);
  useLayoutEffect(() => {
    const page = document.getElementById("root");
    if (page && before.current && who && who !== before.current) rise(page);
    before.current = who;
  }, [who]);
}

function useKnown(): Known {
  const known = use(MeContext);
  if (!known) throw new Error("This needs a <MeProvider> around it.");
  return known;
}

export const useMe = (): Me => useKnown().me;
/** Ask again after something that changes who is using the device, such as signing out. */
export const useRefreshMe = () => useKnown().refresh;
/** The server has just said who this is. */
export const useShowMe = () => useKnown().show;
