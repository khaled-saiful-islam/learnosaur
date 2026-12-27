import type { ReactNode } from "react";
import { Avatar, type AvatarName } from "../../ui/art/Avatar";
import { Nest } from "../../ui/art/Nest";
import { useBusy } from "../../ui/Busy";

/** A nickname may be in any script, or one long word. Always show one with this. */
export const Nickname = ({ children }: { children: string }) => (
  <bdi className="wrap-anywhere">{children}</bdi>
);

type ChildNestProps = {
  nickname: string;
  avatar: AvatarName | null;
  year?: number | null;
  /** Leave out where opening a nest leads to another page. */
  open?: boolean;
  onOpen: () => void;
};

/** A child's place on the parent's home, or an empty nest for the next child. */
export function ChildNest({ nickname, avatar, year, open, onOpen }: ChildNestProps) {
  const { busy } = useBusy();
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-disabled={busy}
      onClick={busy ? undefined : onOpen}
      className="group grid w-full max-w-[340px] justify-items-center outline-offset-8"
    >
      <Nest wide>
        <span className="block h-[clamp(120px,32vw,230px)] md:h-[clamp(150px,19vw,230px)]">
          {avatar && <Avatar name={avatar} />}
        </span>
      </Nest>
      <Sign>
        <span className="block font-display text-2xl leading-tight">
          {nickname.trim() ? <Nickname>{nickname}</Nickname> : "Add a child"}
        </span>
        {year && <span className="block">Year {year}</span>}
      </Sign>
    </button>
  );
}

const Sign = ({ children }: { children: ReactNode }) => (
  <span className="cut mt-2 max-w-full bg-shell px-[18px] py-2 text-center leading-snug text-ink group-hover:bg-sun group-aria-pressed:bg-yolk">
    {children}
  </span>
);
