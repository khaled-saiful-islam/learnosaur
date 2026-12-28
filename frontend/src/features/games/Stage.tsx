import type { ReactNode, Ref } from "react";
import { GameScenery } from "../../ui/art/GameScenery";
import { useGame } from "./GameContext";

type StageProps = {
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
  /** How high the ground is, in pixels. Things on it have dark green behind them. */
  ground: number;
};

/**
 * The valley a board plays in: a sky for what hangs or flies, hills, and ground at the bottom. The
 * sun comes up as items are done. It fills the space that's left, and grows with what's inside.
 */
export function Stage({ children, ref, ground }: StageProps) {
  const { done, total, phase } = useGame();
  return (
    <div ref={ref} data-stage className="relative isolate flex flex-1 flex-col justify-end">
      <div
        className="absolute inset-x-0 -z-10 -mb-[max(22px,3.6vw)]"
        style={{ bottom: `${String(ground)}px` }}
      >
        <GameScenery sunUp={done / total} party={phase === "finished"} />
      </div>
      <div className="absolute inset-x-0 bottom-0 -z-10 bg-land" style={{ height: ground }}>
        <svg
          viewBox="0 0 1440 90"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute bottom-[calc(100%-1px)] h-[clamp(20px,3.4vw,46px)] w-full overflow-visible fill-land"
        >
          <path
            d="M0 92V22C260 70 520 66 760 34C1000 2 1240 16 1440 52V92Z"
            className="-translate-y-2 fill-plum opacity-15"
          />
          <path d="M0 92V22C260 70 520 66 760 34C1000 2 1240 16 1440 52V92Z" />
        </svg>
      </div>
      {children}
    </div>
  );
}
