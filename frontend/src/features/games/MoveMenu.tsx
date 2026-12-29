import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { Avatar } from "../../ui/art/Avatar";
import { Button } from "../../ui/Button";
import { useBusy } from "../../ui/Busy";
import type { FamilyChild } from "../children/useChildren";
import type { ParentsGame } from "./games";
import { EmptyPlace } from "./shelf/EmptyPlace";
import { choicesFor, type Choice } from "./shelf/choices";
import type { Change } from "./useShares";

type MoveMenuProps = {
  game: ParentsGame;
  family: FamilyChild[];
  /** Something else to do with it than what the nests are for */ more?: Choice[];
  /** Whatever lies where the menu comes can go. */ onOpen: () => void;
  onChoose: (change: Change) => void;
};

const SMALL = "text-[0.9375rem] font-bold";

/**
 * The small button under an egg. Everything that dragging does, it does too (SHARE-3). There are
 * many of them, so its name says which game it's for.
 */
export function MoveMenu({ game, family, more = [], onOpen, onChoose }: MoveMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const isIn = family.some(({ id }) => game.shared_with.includes(id));
  const choices = [...choicesFor(game, family), ...more];
  const [only] = choices;

  // An only child has one nest, so there's nothing to choose.
  if (choices.length === 1 && only)
    return (
      <Button
        look="quiet"
        aria-label={`${only.who[0] ? `Put in ${only.who[0].nickname}'s nest` : typeof only.says === "string" ? only.says : ""}: ${game.title}`}
        className={`mt-2 ${SMALL}`}
        onClick={() => {
          onChoose(only.change);
        }}
      >
        <span>{isIn ? "Take it out" : only.who[0] ? <>Put in {only.says}</> : only.says}</span>
      </Button>
    );
  const says = isIn ? "Move" : "Put in a nest";
  const close = () => {
    setIsOpen(false);
    button.current?.focus();
  };
  return (
    <div className="relative mt-2 has-[[role=menu]]:z-20">
      <Button
        ref={button}
        aria-label={`${says}: ${game.title}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        look="quiet"
        className={SMALL}
        onClick={() => {
          if (!isOpen) onOpen();
          setIsOpen(!isOpen);
        }}
      >
        {says}
      </Button>
      {isOpen && (
        <Menu
          words={isIn ? ["Move", game.title, "to"] : ["Put", game.title, "in"]}
          choices={choices}
          onChoose={(change) => {
            close();
            onChoose(change);
          }}
          onClose={close}
          onLeave={() => {
            setIsOpen(false);
          }}
        />
      )}
    </div>
  );
}

/** A menu keeps this far from the side of the page, in px. */
const SIDE = 12;

type MenuProps = {
  /** What it's for, with the game's title in the middle */ words: [string, string, string];
  choices: Choice[];
  onChoose: (change: Change) => void;
  /** Back to the button */ onClose: () => void;
  /** They've gone on to something else. */ onLeave: () => void;
};

/** Beside the button on a wide screen, and at the bottom of a small one, where the thumb is. */
function Menu({ words, choices, onChoose, onClose, onLeave }: MenuProps) {
  const { busy } = useBusy();
  const menu = useRef<HTMLDivElement>(null);
  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
  useLayoutEffect(() => {
    const it = menu.current;
    if (!it) return;
    it.style.removeProperty("--in");
    // Over the first or the last egg it may not fit, and then it moves in.
    const middle = it.offsetLeft + (it.parentElement?.getBoundingClientRect().left ?? 0);
    const [left, right] = [middle - it.offsetWidth / 2, middle + it.offsetWidth / 2];
    const { clientWidth } = document.documentElement;
    const over = Math.max(0, SIDE - left) - Math.max(0, right - (clientWidth - SIDE));
    it.style.setProperty("--in", `${String(over)}px`);
    it.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const look = ({ target }: Event) => {
      // Its own button closes it by itself.
      if (target instanceof Node && !menu.current?.parentElement?.contains(target)) onLeave();
    };
    document.addEventListener("pointerdown", look);
    document.addEventListener("focusin", look);
    return () => {
      document.removeEventListener("pointerdown", look);
      document.removeEventListener("focusin", look);
    };
  }, [onLeave]);

  function onKey(event: KeyboardEvent) {
    const all = items();
    const now = all.indexOf(document.activeElement as HTMLElement);
    const to = {
      ArrowDown: (now + 1) % all.length,
      ArrowUp: (now - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    }[event.key];
    if (event.key === "Escape") onClose();
    else if (to !== undefined) all[to]?.focus();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
  const [before, title, after] = words;
  return (
    <div
      ref={menu}
      role="menu"
      tabIndex={-1}
      aria-label={words.join(" ")}
      data-held
      onKeyDown={onKey}
      className="fixed inset-x-3 bottom-3 z-30 outline-none md:absolute md:inset-x-auto md:bottom-[calc(100%+14px)] md:left-1/2 md:ml-(--in,0px) md:w-max md:max-w-72 md:min-w-56 md:-translate-x-1/2"
    >
      <div className="cut cast relative animate-from-below bg-shell p-2 text-ink md:animate-pop">
        <p aria-hidden="true" className="px-3 pt-2 pb-1 wrap-anywhere md:hidden">
          {before} <b>{title}</b> {after}
        </p>
        {choices.map(({ key, says, who, change }) => (
          <button
            key={key}
            type="button"
            role="menuitem"
            tabIndex={-1}
            aria-disabled={busy}
            onClick={() => {
              if (!busy) onChoose(change);
            }}
            className="cut flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-left leading-snug font-bold -outline-offset-3 hover:bg-sun focus-visible:bg-sun"
          >
            <span aria-hidden="true" className="flex h-10 w-14 shrink-0 justify-center">
              {who.map(({ id, avatar }) => (
                <span key={id} className="min-w-0 flex-1">
                  <Avatar name={avatar} />
                </span>
              ))}
              {who.length === 0 && (
                <span className="w-8">
                  <EmptyPlace className="stroke-verm" />
                </span>
              )}
            </span>
            <span>{says}</span>
          </button>
        ))}
        {/* It points to its own button, wherever the menu had to go. */}
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-[calc(50%-var(--in,0px))] -z-10 size-5 -translate-x-1/2 rotate-45 bg-shell max-md:hidden"
        />
      </div>
    </div>
  );
}
