import { EGG_SHAPE } from "../../ui/art/Egg";
import { range } from "../../ui/art/paint";

/** More than this don't fit beside each other on a phone. */
const ONE_ROW = 15;

/**
 * One small egg for each item. They fill up from the left. On a small phone they're smaller, so two
 * rows of them don't push the game off the screen.
 */
export function Progress({ done, total }: { done: number; total: number }) {
  const words = `${String(done)} of ${String(total)} done`;
  return (
    <div className="relative z-10 bg-land pt-1 pb-3.5 short:pb-2">
      <div
        role="img"
        aria-label={words}
        className="grid grid-cols-[repeat(var(--on-a-phone),auto)] justify-center gap-x-[1.6vw] gap-y-1 sm:grid-cols-[repeat(var(--all),auto)] sm:gap-x-2"
        style={{
          ["--all" as string]: total,
          ["--on-a-phone" as string]: total > ONE_ROW ? Math.ceil(total / 2) : total,
        }}
      >
        {range(total).map((i) => (
          <svg
            key={i}
            viewBox="0 0 100 122"
            className={`w-[min(18px,4.2vw)] overflow-visible short:w-[13px] ${i < done ? "animate-pop fill-yolk" : "fill-shell/28"}`}
          >
            <path d={EGG_SHAPE} />
            {i < done && (
              <path
                d="M12 82l19 -20l19 20l19 -20l19 20"
                fill="none"
                strokeWidth="11"
                className="stroke-verm"
              />
            )}
          </svg>
        ))}
      </div>
      <p role="status" className="sr-only">
        {done > 0 && words}
      </p>
    </div>
  );
}
