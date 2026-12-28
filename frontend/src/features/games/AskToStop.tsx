import { useEffect, useRef } from "react";
import { Button } from "../../ui/Button";
import { useGame } from "./GameContext";
import { Hear } from "./Hear";
import { LIT, useLit } from "./lit";
import { NoVoice } from "./NoVoice";
import { Paper } from "./Paper";
import { PHRASES } from "./phrases";

/** Everything there is to read here, for a child who can't read it yet. */
export const STOP_ALOUD = [
  PHRASES.wantToStop,
  PHRASES.startAgain,
  PHRASES.keepPlaying,
  PHRASES.yesStop,
];

/** Only when something would be lost. The rest of the page is asleep meanwhile. */
export function AskToStop({ onStay, onStop }: { onStay: () => void; onStop: () => void }) {
  const { listen } = useGame();
  const lit = useLit();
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
          <p className="mt-1 text-lg">{PHRASES.startAgain}</p>
          <NoVoice />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-[20px]">
            {listen && <Hear name="Hear the question again" texts={STOP_ALOUD} />}
            <div ref={stay} className="contents">
              <Button
                look="main"
                onClick={onStay}
                className={`min-h-16 px-[20px]! ${LIT}`}
                {...lit(PHRASES.keepPlaying)}
              >
                {PHRASES.keepPlaying}
              </Button>
              <Button
                look="child"
                onClick={onStop}
                className={`bg-pink/60! hover:bg-pink! ${LIT}`}
                {...lit(PHRASES.yesStop)}
              >
                {PHRASES.yesStop}
              </Button>
            </div>
          </div>
        </Paper>
      </div>
    </div>
  );
}
