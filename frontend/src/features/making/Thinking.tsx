import { useEffect, useState } from "react";
import { PaintedEgg } from "../../ui/art/Egg";
import { prefersStillness } from "../../ui/stillness";
import type { Subject } from "../games/content";

const COATS = 3;
const A_COAT_MS = 900;

/**
 * An egg that gets its paint while someone thinks of a game. It covers the box for the words, with
 * the sky behind it: on paper, an egg without paint would hardly be there.
 */
export function Thinking({ subject, hasOwnWords }: { subject: Subject; hasOwnWords: boolean }) {
  const [still] = useState(prefersStillness);
  const [painted, setPainted] = useState(still ? COATS : 0);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => {
      setPainted((now) => (now + 1) % (COATS + 1));
    }, A_COAT_MS);
    return () => {
      clearInterval(timer);
    };
  }, [still]);
  return (
    <div
      role="status"
      className="cut z-1 col-start-1 row-start-1 m-0.5 flex items-center gap-[min(1.25rem,4vw)] bg-sky px-[18px] py-3"
    >
      <span className="block w-[4.5rem] flex-none animate-rock">
        <PaintedEgg painted={painted} hatched={false} subject={subject} />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-[min(1.375rem,6vw)] leading-tight">
          Thinking of a game…
        </span>
        {hasOwnWords && <span className="mt-1 block">What you wrote is kept.</span>}
      </span>
    </div>
  );
}
