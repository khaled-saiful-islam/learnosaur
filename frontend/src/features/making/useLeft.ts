import { useEffect } from "react";
import { useGuarded } from "../../api/useGuarded";
import type { Left } from "./builds";

const SECOND = 1000;

/**
 * How many games the family can still make. If we can't find out, nobody is stopped: the server
 * decides, not this page.
 */
export function useLeft() {
  const { data, reload, replace } = useGuarded<Left>("/api/builds/left");
  const until = data?.left === 0 && data.next_at ? new Date(data.next_at) : null;
  const at = until?.getTime();
  useEffect(() => {
    if (at === undefined) return;
    // The page may stay open until then.
    const timer = setTimeout(() => void reload(), Math.max(at - Date.now(), 0) + SECOND);
    return () => {
      clearTimeout(timer);
    };
  }, [at, reload]);
  return {
    count: data?.left ?? null,
    /** When there's one again, if there are none now */ until,
    /** The server has just said so. */
    noneFor: (seconds: number) => {
      replace({ left: 0, next_at: new Date(Date.now() + seconds * SECOND).toISOString() });
    },
  };
}
