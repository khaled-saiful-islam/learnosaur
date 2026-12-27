import { createContext, use, useMemo, useRef, useState, type ReactNode } from "react";

type Busy = {
  busy: boolean;
  /** False if something else is still going on. */
  begin: () => boolean;
  end: () => void;
};

const BusyContext = createContext<Busy>({ busy: false, begin: () => true, end: () => undefined });

/**
 * The app saves one thing at a time. Meanwhile every button waits, so nobody is taken away from
 * what they've started since, and nothing is sent twice.
 */
export function BusyProvider({ children }: { children: ReactNode }) {
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const value = useMemo(() => {
    const change = (now: boolean) => {
      working.current = now;
      setBusy(now);
    };
    return {
      busy,
      begin: () => {
        if (working.current) return false;
        change(true);
        return true;
      },
      end: () => {
        change(false);
      },
    };
  }, [busy]);
  return <BusyContext value={value}>{children}</BusyContext>;
}

export const useBusy = () => use(BusyContext);
