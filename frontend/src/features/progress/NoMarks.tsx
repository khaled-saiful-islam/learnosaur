import { Button } from "../../ui/Button";
import type { Progress } from "./marks";

/** Said in passing, because the list works without it. Never guess that nothing was practised. */
export const NoMarks = ({ isTrying, tryAgain }: Progress) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
    <p role="status" className="min-w-0">
      We can't show how it's going right now, but everything to learn is here.
    </p>
    <Button aria-disabled={isTrying} onClick={isTrying ? undefined : tryAgain}>
      {isTrying ? "Trying…" : "Try again"}
    </Button>
  </div>
);
