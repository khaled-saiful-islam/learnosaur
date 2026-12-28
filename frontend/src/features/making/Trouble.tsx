import { useLayoutEffect, useRef, type ReactNode } from "react";
import { prefersStillness } from "../../ui/stillness";

type TroubleProps = {
  says: string;
  /** For a field that this is about */ id?: string;
  children?: ReactNode;
};

/**
 * Why there's no game yet, and what to do about it. It comes into view by itself, because the
 * button that was pressed can be far away on a phone.
 */
export function Trouble({ says, id, children }: TroubleProps) {
  const paper = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    paper.current?.scrollIntoView({
      block: "center",
      behavior: prefersStillness() ? "auto" : "smooth",
    });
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
