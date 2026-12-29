import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { api, ApiError } from "../../api/client";
import { useSave } from "../../api/useSave";
import { Button } from "../../ui/Button";
import { LandHeading } from "../../ui/LandHeading";
import { Notice } from "../../ui/Notice";
import { goAcross, goBack, goTo } from "../../ui/route";
import { gameAt } from "../changing/address";
import { useChanges } from "../changing/Changes";
import { Nickname } from "../children/ChildNest";
import type { FamilyChild } from "../children/useChildren";
import type { OpenGame } from "../games/games";
import { makeFor } from "../making/address";
import { startFrom } from "../making/draft";
import { nestsWith } from "./nestsWith";

/** What goes with a game, and what stays (D-28) */
const WHAT_GOES = "Its stars are deleted too, but what was practised with it still counts.";

type AboutGame = { game: OpenGame; family: FamilyChild[] };
type GameActionsProps = AboutGame & {
  /** The child it was made for, if that was a moment ago. The game itself doesn't say. */
  madeFor: string | undefined;
};

/** Make another one like it (MAKE-13), or delete it (SHARE-4). */
export function GameActions({ game, family, madeFor }: GameActionsProps) {
  const [isAsking, setIsAsking] = useState(false);
  const [isBack, setIsBack] = useState(false);
  const child = family.find(({ id }) => id === madeFor) ?? childFor(game, family);
  const deleteIt = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (isBack) deleteIt.current?.focus();
  }, [isBack]);

  if (isAsking)
    return (
      <section className="mt-9">
        <LandHeading arriving>
          <span className="wrap-anywhere">Delete “{game.title}”?</span>
        </LandHeading>
        <DeleteGame
          game={game}
          family={family}
          onKeep={() => {
            setIsAsking(false);
            setIsBack(true);
          }}
        />
      </section>
    );
  return (
    <section aria-label="More to do with it" className="mt-7">
      {child && (
        <p className="mb-3 max-w-[60ch]">
          Would another goal or level be better? Make it again. You get a new game, and this one
          stays.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {child && (
          <Button
            onClick={() => {
              startFrom(game, child, family);
              // A new game is still on the page where it was made. Close that one first, so the
              // page starts with these words, and Back leads to the game.
              flushSync(() => {
                goAcross(gameAt(game.id));
              });
              goTo(makeFor(child.id));
            }}
          >
            Make it again
          </Button>
        )}
        <Button
          ref={deleteIt}
          onClick={() => {
            setIsAsking(true);
            setIsBack(false);
          }}
        >
          Delete this game
        </Button>
      </div>
    </section>
  );
}

/** Whoever has it and is still in its year. Goals belong to a year, so that counts most. */
function childFor({ year, shared_with }: OpenGame, family: FamilyChild[]) {
  const fits = [
    (child: FamilyChild) => child.year === year && shared_with.includes(child.id),
    (child: FamilyChild) => child.year === year,
    (child: FamilyChild) => shared_with.includes(child.id),
    () => true,
  ];
  return fits.map((isFit) => family.find(isFit)).find(Boolean);
}

type DeleteGameProps = AboutGame & { onKeep: () => void };

function DeleteGame({ game, family, onKeep }: DeleteGameProps) {
  const { saving, problem, save } = useSave();
  const { forgetGame } = useChanges();
  const have = family.filter(({ id }) => game.shared_with.includes(id));
  const remove = async () => {
    try {
      await api(`/api/games/${encodeURIComponent(game.id)}`, { method: "DELETE" });
    } catch (error) {
      // Someone was faster. It's gone, and that's what they wanted.
      if (!(error instanceof ApiError) || error.status !== 404) throw error;
    }
    forgetGame(game.id, game.title);
    goBack(nestsWith(have[0]?.id));
  };
  return (
    <div className="mt-3 grid justify-items-start gap-5">
      <p className="max-w-[60ch]">
        <WhoHasIt children={have} /> {WHAT_GOES} You can't undo this.
      </p>
      {problem && <Notice>{problem.message}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onKeep}>Keep it</Button>
        <Button look="danger" onClick={() => void save(remove)}>
          {saving ? "Deleting…" : "Delete it"}
        </Button>
      </div>
    </div>
  );
}

function WhoHasIt({ children: [first, second] }: { children: FamilyChild[] }) {
  if (!first) return <>It isn't in a nest now.</>;
  return (
    <>
      <Nickname>{first.nickname}</Nickname>
      {second && (
        <>
          {" "}
          and <Nickname>{second.nickname}</Nickname>
        </>
      )}{" "}
      {second ? "have" : "has"} it now, and can't play it any more.
    </>
  );
}
