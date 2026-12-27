import { useEffect } from "react";
import { useRefreshMe, type Child } from "../../api/me";
import { useLoad } from "../../api/useLoad";

export type FamilyChild = Child & { year: number; curriculum: string };

/** The parent's own children, oldest entry first. */
export function useChildren() {
  const refreshMe = useRefreshMe();
  const list = useLoad<FamilyChild[]>("/api/children");
  const refused = list.problem?.isRefusal ?? false;
  useEffect(() => {
    // The parent area has locked, so this page must close.
    if (refused) void refreshMe();
  }, [refused, refreshMe]);
  return list;
}
