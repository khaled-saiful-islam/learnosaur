import { EGG_SHAPE } from "../../../ui/art/Egg";
import { GameEgg, type EggLook } from "../../../ui/art/GameEgg";

/** Where an egg stood, while it's somewhere else */
export const EmptyPlace = ({ className = "stroke-shell" }: { className?: string }) => (
  <svg
    viewBox="0 -8 100 130"
    aria-hidden="true"
    data-testid="empty-place"
    className="block w-full overflow-visible"
  >
    <path
      d={EGG_SHAPE}
      fill="none"
      strokeWidth="3.5"
      strokeDasharray="7 8"
      strokeLinecap="round"
      className={className}
    />
  </svg>
);

/**
 * An egg that can be picked up. While it's away it's only hidden: a finger's moves go to the very
 * picture it came down on, and without that picture the page would scroll instead.
 */
export const EggInPlace = ({ game, isAway }: { game: EggLook; isAway: boolean }) => (
  <span className="relative block">
    <span className={isAway ? "invisible" : ""}>
      <GameEgg {...game} />
    </span>
    {isAway && (
      <span className="absolute inset-0">
        <EmptyPlace />
      </span>
    )}
  </span>
);
