import type { ReactNode } from "react";
import { Avatar, type AvatarName } from "../../ui/art/Avatar";
import { Nest } from "../../ui/art/Nest";
import { useBusy } from "../../ui/Busy";
import { countGames } from "../games/games";

/** A nickname may be in any script, or one long word. Always show one with this. */
export const Nickname = ({ children }: { children: string }) => (
  <bdi className="wrap-anywhere">{children}</bdi>
);

type ChildNestProps = {
  nickname: string;
  avatar: AvatarName | null;
  year?: number | null;
  /** The games in it, painted */ eggs?: ReactNode[];
  /** Leave out where opening a nest leads to another page. */
  open?: boolean;
  onOpen: () => void;
  className?: string;
};

/** A child's place on the parent's home, or an empty nest for the next child. */
export function ChildNest(props: ChildNestProps) {
  const { nickname, avatar, year, eggs = [], open, onOpen, className = "" } = props;
  const { busy } = useBusy();
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-disabled={busy}
      onClick={busy ? undefined : onOpen}
      className={`group grid w-full max-w-[340px] justify-items-center outline-offset-8 ${className}`}
    >
      <NestAndSign avatar={avatar} note={year ? noteFor(year, eggs.length) : null} eggs={eggs}>
        {nickname.trim() ? <Nickname>{nickname}</Nickname> : "Add a child"}
      </NestAndSign>
    </button>
  );
}

const noteFor = (year: number, games: number) =>
  `Year ${String(year)}${games > 0 ? `, ${countGames(games)}` : ""}`;

/** Nothing to see: it keeps the room a nest with a short name takes, until the nests arrive. */
export const RoomForANest = () => (
  <div aria-hidden="true" className="invisible grid w-full max-w-[340px] justify-items-center">
    <NestAndSign avatar={null}>&nbsp;</NestAndSign>
  </div>
);

type NestAndSignProps = Pick<ChildNestProps, "avatar"> & {
  /** Under the name */ note?: string | null;
  eggs?: ReactNode[];
  children: ReactNode;
};

/** The newest games come first. Four fit in the nest. */
const MOST_EGGS = 4;

export const NestAndSign = ({ avatar, note, eggs = [], children }: NestAndSignProps) => (
  <>
    <Nest wide eggs={eggs.length > 0 && eggs.slice(0, MOST_EGGS)}>
      <span className="block h-[clamp(120px,32vw,230px)] md:h-[clamp(150px,19vw,230px)]">
        {avatar && <Avatar name={avatar} />}
      </span>
    </Nest>
    <Sign>
      <span className="block font-display text-2xl leading-tight">{children}</span>
      {note && <span className="block">{note}</span>}
    </Sign>
  </>
);

const Sign = ({ children }: { children: ReactNode }) => (
  <span className="cut mt-2 max-w-full bg-shell px-[18px] py-2 text-center leading-snug text-ink group-hover:bg-sun group-aria-pressed:bg-yolk">
    {children}
  </span>
);
