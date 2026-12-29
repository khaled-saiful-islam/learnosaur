import { GameEgg } from "../../ui/art/GameEgg";
import { LOOKS } from "../../ui/Button";
import { Land } from "../../ui/Land";
import { Link } from "../../ui/route";
import { bankOf } from "./address";

type BankSignProps = {
  /** The child whose nest is open */ childId: string | undefined;
  /** There's little else on the shelf, so this is the next best thing to do. */ isLarge?: boolean;
};

/** The way into the Games bank. Beside a shelf full of games it's quiet. */
export const BankSign = ({ childId, isLarge = false }: BankSignProps) => (
  <Link
    to={bankOf({ childId: childId ?? null })}
    className={`${isLarge ? LOOKS.light : LOOKS.quiet} group/bank inline-flex max-w-full items-center gap-3 max-sm:gap-2 max-sm:px-3.5! ${isLarge ? "py-1.5!" : "py-1.5! lg:py-0.5!"} text-left leading-tight`}
  >
    <span
      aria-hidden="true"
      className={`flex shrink-0 ${isLarge ? "*:w-[min(2.5rem,10vw)]" : "*:w-6 sm:*:w-7"}`}
    >
      <span className="rotate-[-9deg] transition-[rotate] duration-200 group-hover/bank:rotate-[-18deg]">
        <GameEgg subject="maths" level="easy" />
      </span>
      <span className="-mx-1.5 -translate-y-1 transition-[translate] duration-200 group-hover/bank:-translate-y-2">
        <GameEgg subject="english" />
      </span>
      <span className="rotate-9 transition-[rotate] duration-200 group-hover/bank:rotate-18">
        <GameEgg subject="maths" level="advanced" />
      </span>
    </span>
    <span className="min-w-0">
      <b className={`block ${isLarge ? "font-display text-[min(1.5rem,7.5vw)] font-normal" : ""}`}>
        Games bank
      </b>{" "}
      <span className="block text-[0.9375rem] font-normal">Ready-made games for every year</span>
    </span>
  </Link>
);

/** For a family that has no games yet. Making one still comes first. */
export const StartWithReadyMade = ({ childId }: { childId: string }) => (
  <Land ground="hill" className="pt-3 pb-[clamp(56px,10vw,100px)] lg:pb-[clamp(48px,6vw,96px)]">
    <section aria-labelledby="ready-made" className="flex flex-wrap items-center gap-x-8 gap-y-4">
      <h2 id="ready-made" className="text-[clamp(1.625rem,3vw,2.25rem)]">
        Or start with a ready-made game
      </h2>
      <BankSign childId={childId} isLarge />
    </section>
  </Land>
);
