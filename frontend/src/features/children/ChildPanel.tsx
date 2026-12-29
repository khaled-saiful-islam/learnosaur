import { useState, type ReactNode } from "react";
import { api } from "../../api/client";
import { Button, LOOKS } from "../../ui/Button";
import { Bloom } from "../../ui/art/Bloom";
import { LandHeading } from "../../ui/LandHeading";
import { Link } from "../../ui/route";
import { syllabusOf } from "../syllabus/address";
import { ChildForm, type ChildAnswers } from "./ChildForm";
import { Nickname } from "./ChildNest";
import { DeleteChild } from "./DeleteChild";
import { NewPin } from "./NewPin";
import { FIRST_SUBJECT } from "../games/games";
import type { FamilyChild } from "./useChildren";

type ChildPanelProps = {
  child: FamilyChild;
  /** The way to a new game, if the egg between the nests isn't one */
  makeGame: ReactNode;
  /** What's in this nest, or null if we don't know. */ games: ReactNode;
  /** How many, in words */ count: string | null;
  /** The parent has just opened this nest, rather than found it open. */
  arriving: boolean;
  /** The parent starts or leaves a change, so the last message is old news. */
  onTurn: () => void;
  onPreview: (answers: ChildAnswers) => void;
  /** Something was saved. Load the children again and say what happened. */
  onSaved: (message: ReactNode) => Promise<void>;
  onDeleted: (message: ReactNode) => Promise<void>;
};

/** What the parent can see and change about one child. */
export function ChildPanel(props: ChildPanelProps) {
  const { child, makeGame, games, count, arriving } = props;
  const { onTurn, onPreview, onSaved, onDeleted } = props;
  const [doing, setDoing] = useState<"details" | "pin" | "delete" | null>(null);
  const [returning, setReturning] = useState(false);
  const { id, nickname, year } = child;
  const name = <Nickname>{nickname}</Nickname>;

  function backToChild() {
    setDoing(null);
    setReturning(true);
  }
  function cancel() {
    backToChild();
    onTurn();
  }
  async function saved(message: ReactNode) {
    await onSaved(message);
    backToChild();
  }

  if (doing === "details") {
    return (
      <div key={doing}>
        <LandHeading arriving>Change {name}'s details</LandHeading>
        <ChildForm
          child={child}
          onPreview={onPreview}
          onCancel={cancel}
          save={async (_, changes) => {
            // Not every answer: someone may have changed another one on their own device.
            await api(`/api/children/${id}`, { method: "PATCH", json: changes });
            await saved("Saved.");
          }}
        />
      </div>
    );
  }
  if (doing === "pin") {
    return (
      <div key={doing}>
        <LandHeading arriving>A new PIN for {name}</LandHeading>
        <NewPin
          onCancel={cancel}
          save={async (pin) => {
            await api(`/api/children/${id}/pin`, { method: "PUT", json: { pin } });
            await saved(<>{name} has a new PIN.</>);
          }}
        />
      </div>
    );
  }
  if (doing === "delete") {
    return (
      <div key={doing}>
        <LandHeading arriving>Delete {name}?</LandHeading>
        <DeleteChild
          nickname={nickname}
          onCancel={cancel}
          remove={async () => {
            await api(`/api/children/${id}`, { method: "DELETE" });
            await onDeleted(<>{name}'s nest is deleted.</>);
          }}
        />
      </div>
    );
  }
  return (
    <div key="look">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <LandHeading arriving={arriving || returning}>{name}</LandHeading>
          <p className="mt-1">
            Year {year}, Cambridge Primary.{count && ` ${count}.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to={syllabusOf(id, FIRST_SUBJECT)}
            className={`${LOOKS.light} inline-flex max-w-full items-center gap-3 font-bold`}
          >
            <span className="w-9 shrink-0">
              <Bloom kind={2} petals={7} />
            </span>
            <span>What {name} learns</span>
          </Link>
          {makeGame}
        </div>
      </div>
      {games}
      {/* Not needed often, so they're last and quiet. */}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        {(
          [
            ["details", "Change details"],
            ["pin", "New PIN"],
            ["delete", "Delete"],
          ] as const
        ).map(([what, label]) => (
          <Button
            key={what}
            look="quiet"
            onClick={() => {
              onTurn();
              setDoing(what);
            }}
          >
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
