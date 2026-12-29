import { useLayoutEffect, useRef, type ReactNode } from "react";
import { prefersStillness } from "../../ui/stillness";

type TroubleProps = {
  says: string;
  /** For a field that this is about */ id?: string;
  children?: ReactNode;
};

/** From here on they're reading or writing somewhere, and the page mustn't move by itself. */
const FIRST_MOVES = ["pointerdown", "wheel", "keydown"];

/**
 * Why there's no game yet, and what to do about it. It comes into view by itself, because the
 * button that was pressed can be far away on a phone. What stands above it can come later, such as
 * the goals they picked, and that would push it off the screen again. So it's brought back each
 * time the page grows or shrinks, until they do something.
 */
export function Trouble({ says, id, children }: TroubleProps) {
  const paper = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // It also looks once at the start, when the whole page is there.
    const watcher = new ResizeObserver(() => {
      paper.current?.scrollIntoView({
        block: "center",
        behavior: prefersStillness() ? "auto" : "smooth",
      });
    });
    watcher.observe(document.body);
    const listening = new AbortController();
    const stop = () => {
      watcher.disconnect();
      listening.abort();
    };
    for (const move of FIRST_MOVES)
      window.addEventListener(move, stop, { passive: true, signal: listening.signal });
    return stop;
  }, [says]);
  return (
    <div ref={paper} className="cut cast mb-6 grid animate-note gap-3 bg-shell px-5 py-4 text-ink">
      <p role="alert" id={id} className="font-bold wrap-anywhere">
        {says}
      </p>
      {children}
    </div>
  );
}
