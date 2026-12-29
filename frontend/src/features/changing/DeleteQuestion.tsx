import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../api/client";
import { useSave } from "../../api/useSave";
import { Button, type LOOKS } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import type { OpenGame } from "../games/games";
import { useChanges } from "./Changes";

type DeleteQuestionProps = {
  game: OpenGame;
  itemId: string;
  /** What the button says */ children: ReactNode;
  /** What it's called, if there's more than one on the page */ label?: string;
  look?: keyof typeof LOOKS;
  /** Another way to go on. While it asks, that isn't there. */ beside?: ReactNode;
  /** Something else has to end first. */ held?: boolean;
  /** It's gone, or it was already. This is the game without it. */
  onDeleted: (newest: OpenGame) => void;
};

/** Delete one question of a game (SHARE-4). It asks once, right where they pressed. */
export function DeleteQuestion({ game, itemId, held = false, ...props }: DeleteQuestionProps) {
  const { children, label, look = "light", beside, onDeleted } = props;
  const { saving, problem, save, forget } = useSave();
  const { forgetQuestion } = useChanges();
  const [isAsking, setIsAsking] = useState(false);
  // The game can't do without it. Asking again wouldn't help, but changing it would.
  const isNeeded = problem?.status === 409;
  const asks = isAsking && !isNeeded;
  const question = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const didAsk = useRef(false);
  const id = useId();
  useLayoutEffect(() => {
    if (asks) {
      question.current?.focus({ preventScroll: true });
      question.current?.parentElement?.scrollIntoView({ block: "nearest" });
    } else if (didAsk.current) button.current?.focus();
    didAsk.current = asks;
  }, [asks]);

  const remove = async () => {
    const path = `/api/games/${encodeURIComponent(game.id)}/items/${encodeURIComponent(itemId)}`;
    const newest = await api<OpenGame>(path, { method: "DELETE" });
    forgetQuestion(game, itemId, newest);
    onDeleted(newest);
  };

  if (!asks)
    return (
      <div className="grid gap-3">
        {isNeeded && <Notice>{problem.message}</Notice>}
        <div className="flex flex-wrap items-center gap-3">
          {beside}
          <Button
            ref={button}
            look={look}
            aria-label={label}
            {...(held && { "aria-disabled": true })}
            onClick={() => {
              if (held) return;
              forget();
              setIsAsking(true);
            }}
          >
            {children}
          </Button>
        </div>
      </div>
    );
  return (
    <div role="group" aria-labelledby={id} className="grid scroll-my-4 gap-3">
      <p ref={question} id={id} tabIndex={-1} className="max-w-[60ch] outline-none">
        <strong>Delete this question?</strong> A child who's playing now still finishes with it.
      </p>
      {problem && <Notice>{problem.message}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        {/* In a list, "Keep it" is where "Delete" was. Whoever taps on and on deletes nothing. */}
        <Button look="danger" onClick={() => void save(remove)}>
          {saving ? "Deleting…" : "Delete it"}
        </Button>
        <Button
          onClick={() => {
            setIsAsking(false);
          }}
        >
          Keep it
        </Button>
      </div>
    </div>
  );
}
