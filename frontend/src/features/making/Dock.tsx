import type { ReactNode } from "react";
import { Avatar, type AvatarName } from "../../ui/art/Avatar";
import { GameEgg, type EggLook } from "../../ui/art/GameEgg";
import { Land } from "../../ui/Land";
import { useStays } from "../../ui/useStays";

type DockProps = {
  egg: EggLook;
  /** Whose game it will be. There's only room for them on a wide screen. */ avatar: AvatarName;
  children: ReactNode;
};

/** The ground at the bottom, always in sight, with the button and the egg this will become. */
export function Dock({ egg, avatar, children }: DockProps) {
  const { bar, stays } = useStays<HTMLDivElement>();
  return (
    <div
      ref={bar}
      data-held
      className={`z-20 mt-auto ${stays ? "sticky bottom-0 sideways:relative sideways:bottom-auto" : "relative"}`}
    >
      <div
        key={avatar}
        className="absolute right-[calc(5vw+min(17vw,240px)+8px)] bottom-[calc(100%+0.5vw)] w-[min(12vw,200px)] animate-pop max-xl:hidden"
      >
        <Avatar name={avatar} />
      </div>
      <Land className="pb-4">
        <div className="mx-auto flex min-h-[68px] max-w-[calc(var(--page)-40px)] items-center justify-between gap-4">
          {/* On wider screens the egg stands on its own, so leave its place free. */}
          <div className="flex min-w-0 flex-wrap items-center gap-x-[18px] gap-y-2 md:mr-[calc(clamp(150px,17vw,240px)+16px)]">
            {children}
          </div>
          <div
            key={`${egg.subject} ${egg.level ?? ""}`}
            className="relative -mt-11 w-[84px] flex-none animate-bump md:absolute md:right-[max(20px,5vw)] md:bottom-5 md:w-[clamp(150px,17vw,240px)]"
          >
            <GameEgg {...egg} />
          </div>
        </div>
      </Land>
    </div>
  );
}
