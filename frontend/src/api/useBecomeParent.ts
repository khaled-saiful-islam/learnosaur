import { forgetNotes } from "./notes";
import { useOpenArea } from "./useOpenArea";

type LetIn = {
  key: string;
  /** This device didn't belong to their family until now. */ is_new_here?: boolean;
};

/** Send what makes this person the parent, then open their area. */
export function useBecomeParent() {
  const open = useOpenArea();
  return async (path: string, json: unknown, celebrate?: () => Promise<void>) => {
    await open<LetIn>(path, {
      json,
      celebrate,
      away: "You were away, so type your password again.",
      // The server may have let another family in, and next time it no longer says they're new.
      onLeft: forgetNotes,
      who: ({ is_new_here: isNewHere }) => {
        // Another family may have used this tab before.
        if (isNewHere) forgetNotes();
        return { role: "parent", child: null };
      },
    });
  };
}
