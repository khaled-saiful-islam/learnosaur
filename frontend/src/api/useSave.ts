import { useRef, useState } from "react";
import { useBusy } from "../ui/Busy";
import { ApiError } from "./client";
import { useRefreshMe } from "./me";

type HowToSave = {
  /** Don't wait for something else that's being sent. For what must always work, such as Sign out. */
  always?: boolean;
};

/** Send something, one at a time, and remember what went wrong. */
export function useSave({ always = false }: HowToSave = {}) {
  const refresh = useRefreshMe();
  const { begin, end } = useBusy();
  const [saving, setSaving] = useState(false);
  const isSaving = useRef(false);
  const [problem, setProblem] = useState<ApiError | null>(null);

  async function save(action: () => Promise<void>) {
    // Look at this first: whoever begins also has to end it, or the whole app stays busy.
    if (isSaving.current) return;
    const isAlone = begin();
    if (!isAlone && !always) return;
    isSaving.current = true;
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
      isSaving.current = false;
      setSaving(false);
      if (isAlone) end();
    }
  }

  const forget = () => {
    setProblem(null);
  };
  return { saving, problem, save, forget };
}
