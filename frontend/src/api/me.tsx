import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "./client";

export type Child = { id: string; nickname: string; avatar: string };

/** Who is using this device. "device" means the family is known, but not who is holding it. */
export type Me = { role: "guest" | "device" | "parent" | "child"; child: Child | null };

type Known = { me: Me; refresh: () => Promise<void> };
type State = { me: Me | null; problem: string | null };

const ASKING: State = { me: null, problem: null };

const MeContext = createContext<Known | null>(null);

async function ask(): Promise<State> {
  try {
    return { me: await api<Me>("/api/me"), problem: null };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { me: null, problem: error.message };
  }
}

type MeProviderProps = {
  children: ReactNode;
  waiting: ReactNode;
  failed: (problem: string, tryAgain: () => void) => ReactNode;
};

/** Ask the server who this is before showing anything, so nobody sees a page that isn't theirs. */
export function MeProvider({ children, waiting, failed }: MeProviderProps) {
  const [{ me, problem }, setState] = useState(ASKING);

  const refresh = useCallback(async () => {
    setState(await ask());
  }, []);

  useEffect(() => {
    void ask().then(setState);
  }, []);

  function tryAgain() {
    setState(ASKING);
    void refresh();
  }

  if (problem) return failed(problem, tryAgain);
  if (!me) return waiting;
  return <MeContext value={{ me, refresh }}>{children}</MeContext>;
}

function useKnown(): Known {
  const known = use(MeContext);
  if (!known) throw new Error("This needs a <MeProvider> around it.");
  return known;
}

export const useMe = (): Me => useKnown().me;
/** Ask again after something that changes who is using the device, such as signing in. */
export const useRefreshMe = () => useKnown().refresh;
