import { Button } from "../../ui/Button";

export const SoundSwitch = ({ on, onSwitch }: { on: boolean; onSwitch: () => void }) => (
  <Button
    look="child"
    aria-label="Sound"
    aria-pressed={on}
    onClick={onSwitch}
    className="flex min-w-16 items-center justify-center gap-2"
  >
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className="w-7 stroke-ink"
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
    >
      <path d="M12 25V8L26 5V22" strokeLinejoin="round" />
      <ellipse cx="8.5" cy="25" rx="4" ry="3.2" className="fill-ink" />
      <ellipse cx="22.5" cy="22" rx="4" ry="3.2" className="fill-ink" />
      {!on && <path d="M4 3L29 29" strokeWidth="4" className="stroke-verm" />}
    </svg>
    <span className="max-sm:hidden sideways:hidden">{on ? "Sound on" : "Sound off"}</span>
  </Button>
);
