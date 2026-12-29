import type { ReactNode } from "react";
import { Avatar, type AvatarName } from "../../ui/art/Avatar";
import { Nest } from "../../ui/art/Nest";
import { useBusy } from "../../ui/Busy";
import { countGames } from "../games/games";

/** A nickname may be in any script, or one long word. Always show one with this. */
export const Nickname = ({ children }: { children: string }) => (
  <bdi className="wrap-anywhere">{children}</bdi>
);

/**
 * While a game is carried: this nest can have it, it's right above this nest, or this nest can't
 * have it because it's in there already.
 */
export type Target = "ready" | "over" | "no";

type ChildNestProps = {
  nickname: string;
  avatar: AvatarName | null;
  year?: number | null;
  /** How many games are in it */ count?: number;
  /** The first ones, painted */ eggs?: ReactNode[];
  /** Leave out where opening a nest leads to another page. */
  open?: boolean;
  onOpen: () => void;
  /** Which nest this is, for a game that's dropped on it */ place?: string;
  target?: Target | undefined;
  /** The game that has just come in */ happyAbout?: string | undefined;
  className?: string;
};

/** A child's place on the parent's home, or an empty nest for the next child. */
export function ChildNest(props: ChildNestProps) {
  const { nickname, avatar, year, count = 0, eggs = [], open, onOpen, className = "" } = props;
  const { place, target, happyAbout } = props;
  const { busy } = useBusy();
  const isWaiting = target === "ready" || target === "over";
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-disabled={busy}
      onClick={busy ? undefined : onOpen}
      data-place={place}
      data-target={target}
      className={`group grid w-full max-w-[var(--nest,calc(340px*var(--big)))] justify-items-center outline-offset-8 transition-[translate,opacity,scale] duration-250 data-[target=no]:opacity-55 motion-safe:data-[target=over]:-translate-y-3 motion-safe:data-[target=over]:scale-104 motion-safe:data-[target=ready]:-translate-y-1.5 ${className}`}
    >
      <NestAndSign
        avatar={avatar}
        note={year ? noteFor(year, count) : null}
        eggs={eggs}
        happyAbout={happyAbout}
        instead={
          isWaiting && (
            <>
              Put in <Nickname>{nickname}</Nickname>'s nest
            </>
          )
        }
      >
        {nickname.trim() ? <Nickname>{nickname}</Nickname> : "Add a child"}
      </NestAndSign>
    </button>
  );
}

const noteFor = (year: number, games: number) =>
  `Year ${String(year)}${games > 0 ? `, ${countGames(games)}` : ""}`;

type NestAndSignProps = Pick<ChildNestProps, "avatar" | "happyAbout"> & {
  /** Under the name */ note?: string | null;
  eggs?: ReactNode[];
  /** What the sign says for now. It hangs over the usual one, so nothing changes its place. */
  instead?: ReactNode;
  children: ReactNode;
};

/** The newest games come first. Four fit in the nest. */
export const MOST_EGGS = 4;

export const NestAndSign = (props: NestAndSignProps) => {
  const { avatar, note, eggs = [], happyAbout, instead, children } = props;
  return (
    <>
      <Nest wide eggs={eggs.length > 0 && eggs.slice(0, MOST_EGGS)}>
        {/* It looks up at an egg that's coming. */}
        <span
          key={happyAbout}
          className={`block h-[var(--dino,clamp(120px,32vw,230px))] origin-[42%_96%] transition-[rotate,translate] duration-300 md:h-[var(--dino,clamp(150px,19vw,230px))] motion-safe:group-data-[target=over]:-translate-y-[6%] motion-safe:group-data-[target=over]:-rotate-9 motion-safe:group-data-[target=ready]:-rotate-4 ${happyAbout ? "animate-bump" : ""}`}
        >
          {avatar && <Avatar name={avatar} />}
        </span>
      </Nest>
      <span
        className={`relative mt-2 max-w-full ${instead ? "flex w-full justify-center" : "block"}`}
      >
        <Sign className={instead ? "invisible" : ""}>
          <span className="block font-display text-2xl leading-tight">{children}</span>
          {note && <span className="block">{note}</span>}
        </Sign>
        {instead && (
          // As wide as the nest at most, so a long name can't push it off the page
          <span className="absolute inset-x-0 top-0 flex animate-pop justify-center">
            <Sign className="cast bg-sun font-display text-xl leading-tight text-balance group-data-[target=over]:bg-yolk">
              {instead}
            </Sign>
          </span>
        )}
      </span>
    </>
  );
};

const Sign = ({ className = "", children }: { className?: string; children: ReactNode }) => (
  <span
    className={`cut block max-w-full bg-shell px-[18px] py-2 text-center leading-snug text-ink group-hover:bg-sun group-aria-pressed:bg-yolk ${className}`}
  >
    {children}
  </span>
);
