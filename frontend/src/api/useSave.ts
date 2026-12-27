import { useState } from "react";
import { ApiError } from "./client";

/** Send something once at a time, and remember what went wrong. */
export function useSave() {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);

  async function save(action: () => Promise<void>) {
    if (saving) return;
    setSaving(true);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setProblem(error);
    } finally {
      setSaving(false);
    }
  }

  return { saving, problem, save };
}
