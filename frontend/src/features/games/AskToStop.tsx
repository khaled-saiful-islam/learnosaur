import { useEffect, useRef } from "react";
import { Button } from "../../ui/Button";
import { Paper } from "./Paper";
import { PHRASES } from "./phrases";

/** Only when something would be lost. The rest of the page is asleep meanwhile. */
export function AskToStop({ onStay, onStop }: { onStay: () => void; onStop: () => void }) {
  const stay = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stay.current?.querySelector("button")?.focus();
  }, []);
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-auto bg-ink/45 py-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ask-to-stop"
        className="w-full"
        onKeyDown={({ key }) => {
          if (key === "Escape") onStay();
        }}
      >
        <Paper>
          <h2 id="ask-to-stop" className="text-[clamp(1.625rem,4vw,2.125rem)]">
            {PHRASES.wantToStop}
          </h2>
          <p className="mt-1 text-lg">Next time, you start again from the beginning.</p>
          <div ref={stay} className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Button look="main" onClick={onStay} className="min-h-16">
              Keep playing
            </Button>
            <Button look="child" onClick={onStop} className="bg-pink/60">
              Yes, stop
            </Button>
          </div>
        </Paper>
      </div>
    </div>
  );
}
