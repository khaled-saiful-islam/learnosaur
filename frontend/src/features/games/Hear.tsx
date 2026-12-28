import { useGame } from "./GameContext";

const Speaker = ({ talking }: { talking: boolean }) => (
  <svg
    viewBox="0 0 48 48"
    aria-hidden="true"
    className="size-full overflow-visible"
    fill="none"
    stroke="currentColor"
    strokeWidth="4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M7 19h7l11 -9v28l-11 -9h-7Z" fill="currentColor" />
    <path d="M32 18q5 6 0 12" className={talking ? "animate-sound" : ""} />
    <path
      d="M37 12q10 12 0 24"
      className={talking ? "animate-sound" : ""}
      style={{ animationDelay: "0.15s" }}
    />
  </svg>
);

type HearProps = {
  /** For a screen reader: "Hear the question" */
  name: string;
  /** Read one after another */
  texts: string[];
  /** Words to show beside the picture. The whole button then reads them. */
  children?: string;
  className?: string;
};

/**
 * Reads something aloud, as often as the child likes. It's never also a move. Its size is in
 * pixels: when someone makes the text larger, the words need that room.
 */
export function Hear({ name, texts, children, className = "" }: HearProps) {
  const { voice } = useGame();
  const talking = voice.speaking !== null && texts.includes(voice.speaking);
  return (
    <button
      type="button"
      data-hear
      aria-label={name}
      onClick={() => {
        voice.say(texts);
      }}
      className={`cut inline-flex min-h-[64px] min-w-[64px] items-center justify-center gap-[8px] p-[10px] text-ink transition-[background,scale] duration-150 active:scale-95 ${talking ? "bg-yolk" : "bg-pink/60 hover:bg-pink"} ${className}`}
    >
      <span className={`shrink-0 ${children ? "size-[28px]" : "size-[36px]"}`}>
        <Speaker talking={talking} />
      </span>
      {children}
    </button>
  );
}
