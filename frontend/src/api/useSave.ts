import { useState } from "react";
import { useBusy } from "../ui/Busy";
import { ApiError } from "./client";
import { useRefreshMe } from "./me";

/** Send something, one at a time, and remember what went wrong. */
export function useSave() {
  const refresh = useRefreshMe();
  const { begin, end } = useBusy();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);

  async function save(action: () => Promise<void>) {
    if (!begin()) return;
    setSaving(true);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setProblem(error);
      // Perhaps the parent area has locked, or another tab signed out. Then this page must close.
      // Don't make anyone wait for that: it may only be a wrong password or PIN.
      if (error.isRefusal) void refresh();
    } finally {
      setSaving(false);
      end();
    }
  }

  const forget = () => {
    setProblem(null);
  };
  return { saving, problem, save, forget };
}
