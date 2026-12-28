/** An empty circle, or one with a tick in it */
export const Mark = ({ picked }: { picked: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="w-[22px] flex-none">
    <circle cx="12" cy="12" r="10" fill="none" strokeWidth="2.4" className="stroke-ink" />
    {picked && (
      <path
        d="M7 12.5L10.8 16L17 8"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-ink"
      />
    )}
  </svg>
);

type RightOneProps = {
  /** The same for all that belong together */ name: string;
  /** What it says */ says: string;
  /** What it belongs to, for whoever can't see that */ of: string;
  picked: boolean;
  held: boolean;
  onPick: () => void;
};

/** Which one is it? A piece of paper to tap, under each of them. The one picked is yellow. */
export const RightOne = ({ name, says, of, picked, held, onPick }: RightOneProps) => (
  <label className="cut relative inline-flex min-h-12 items-center gap-2 bg-shell px-3 py-2 text-left leading-tight text-ink hover:bg-pink has-checked:bg-yolk has-checked:font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ink in-[.on-dark]:has-focus-visible:outline-yolk">
    <input
      type="radio"
      name={name}
      checked={picked}
      aria-disabled={held}
      aria-label={`${says}: ${of}`}
      onChange={() => {
        if (!held) onPick();
      }}
      className="absolute inset-0 size-full cursor-pointer appearance-none outline-none"
    />
    <Mark picked={picked} />
    {says}
  </label>
);
