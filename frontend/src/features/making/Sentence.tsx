import { useId, useRef, useState, type ReactNode } from "react";
import { Smile } from "../../ui/art/Smile";
import { useBusy } from "../../ui/Busy";
import { PageHeading } from "../../ui/Page";
import { goAcross } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import { tapTime, useSecondTap } from "../games/boards/useSecondTap";
import type { GameType, Level, Subject } from "../games/content";
import { LEVELS, SUBJECTS } from "../games/games";
import { makeFor } from "./address";
import type { MakingWork } from "./draft";
import { ANY_WAY, aOrAn, WAYS } from "./words";

type Word = "subject" | "child" | "level" | "way";
type Choice = { key: string; words: ReactNode; chosen: boolean; choose: () => void };

const keysOf = <K extends string>(of: Record<K, string>) => Object.keys(of) as K[];

type SentenceProps = {
  child: FamilyChild;
  family: FamilyChild[];
  work: MakingWork;
  /** Null: we don't know which ones there are */ subjects: Subject[] | null;
  /** How a game in this subject can be played. Null: the same */ ways: GameType[] | null;
};

/** Making a game is finishing a sentence. Tap a word to change it. */
export function Sentence({ child, family, work, subjects, ways }: SentenceProps) {
  // While something is on its way, nothing may change.
  const { busy } = useBusy();
  const { draft, change, chooseSubject } = work;
  const all = subjects ?? [draft.subject];
  // Until we know, only the one that's chosen: that there are others would be a guess.
  const allWays = keysOf<GameType>(WAYS).filter((it) => ways?.includes(it) ?? it === draft.type);
  const [open, setOpen] = useState<Word | null>(null);
  const tray = useId();
  const words = useRef(new Map<Word, HTMLButtonElement | null>());
  const isSecondTap = useSecondTap();

  function close(back: Word) {
    setOpen(null);
    words.current.get(back)?.focus();
  }

  const choices: Record<Word, { label: string; note?: ReactNode; all: Choice[] }> = {
    subject: {
      label: "Subject",
      note:
        subjects?.length === 1 && all.includes(draft.subject) && "It's the only subject for now.",
      all: all.map((subject) => ({
        key: subject,
        words: SUBJECTS[subject],
        chosen: subject === draft.subject,
        choose: () => {
          chooseSubject(subject);
        },
      })),
    },
    child: {
      label: "Who it's for",
      note: family.length > 1 && draft.prompt.trim() !== "" && (
        <>
          What you wrote stays on <Nickname>{child.nickname}</Nickname>'s page.
        </>
      ),
      all: family.map(({ id, nickname, year }) => ({
        key: id,
        words: (
          <>
            <Nickname>{nickname}</Nickname>, Year {year}
          </>
        ),
        chosen: id === child.id,
        choose: () => {
          goAcross(makeFor(id));
        },
      })),
    },
    level: {
      label: "Level",
      note: `Advanced is harder, but still Year ${String(child.year)} work.`,
      all: keysOf<Level>(LEVELS).map((level) => ({
        key: level,
        words: LEVELS[level],
        chosen: level === draft.level,
        choose: () => {
          change({ level });
        },
      })),
    },
    way: {
      label: "How it's played",
      all: [null, ...allWays].map((type) => ({
        key: type ?? "any",
        words: type ? WAYS[type] : ANY_WAY,
        chosen: type === draft.type,
        choose: () => {
          change({ type });
        },
      })),
    },
  };

  const word = (name: Word, text: string) => (
    <button
      type="button"
      ref={(button) => {
        words.current.set(name, button);
      }}
      aria-expanded={open === name}
      aria-controls={open === name ? tray : undefined}
      aria-disabled={busy}
      onClick={(tap) => {
        if (busy || isSecondTap(name, tapTime(tap))) return;
        setOpen(open === name ? null : name);
      }}
      className="cut inline-block max-w-full bg-shell px-[0.32em] pb-[0.04em] text-left leading-[1.22] transition-colors duration-150 hover:bg-pink aria-expanded:bg-yolk"
    >
      <WithSmile up={open === name}>{text}</WithSmile>
    </button>
  );

  return (
    <div>
      <PageHeading tab="Make a game" size="sentence">
        Make {aOrAn(SUBJECTS[draft.subject])} {word("subject", SUBJECTS[draft.subject])} game for{" "}
        {word("child", child.nickname)} at {word("level", LEVELS[draft.level])} level,{" "}
        <span className="whitespace-nowrap">played by</span>{" "}
        {word("way", draft.type ? WAYS[draft.type] : ANY_WAY)}
      </PageHeading>
      {open && (
        <Tray
          key={open}
          id={tray}
          {...choices[open]}
          onClose={() => {
            close(open);
          }}
        />
      )}
    </div>
  );
}

type TrayProps = {
  id: string;
  label: string;
  note?: ReactNode;
  all: Choice[];
  onClose: () => void;
};

/** What one word can be. The keyboard starts at the one it is now, if that's still one of them. */
const Tray = ({ id, label, note, all, onClose }: TrayProps) => (
  <div
    id={id}
    role="group"
    aria-label={label}
    onKeyDown={({ key }) => {
      if (key === "Escape") onClose();
    }}
    className="mt-4 flex animate-note flex-wrap items-center gap-2.5"
  >
    {all.map(({ key, words, chosen, choose }, i) => (
      <button
        key={key}
        type="button"
        autoFocus={chosen || (i === 0 && !all.some((each) => each.chosen))}
        aria-pressed={chosen}
        onClick={() => {
          if (!chosen) choose();
          onClose();
        }}
        className="cut min-h-12 max-w-full bg-ink px-5 py-2.5 text-left text-shell transition-[background,scale] duration-150 wrap-anywhere hover:bg-hill active:scale-97 aria-pressed:bg-yolk aria-pressed:text-ink"
      >
        {words}
      </button>
    ))}
    {note && <p>{note}</p>}
  </div>
);

/** It holds on to the last letter, so it never stands alone on the next line. */
function WithSmile({ up, children }: { up: boolean; children: string }) {
  const last = Array.from(new Intl.Segmenter().segment(children)).at(-1)?.segment ?? "";
  return (
    <bdi className="wrap-anywhere">
      {children.slice(0, children.length - last.length)}
      <span className="whitespace-nowrap">
        {last}
        <span className="ml-[0.28em] inline-block align-[0.14em] leading-none">
          <Smile up={up} />
        </span>
      </span>
    </bdi>
  );
}
