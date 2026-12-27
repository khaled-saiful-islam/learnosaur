import type { ReactNode } from "react";
import { api } from "../../api/client";
import { LandHeading } from "../../ui/LandHeading";
import { ChildForm, type ChildAnswers } from "./ChildForm";
import { Nickname } from "./ChildNest";
import type { FamilyChild } from "./useChildren";

/** The only curriculum for now (CURR-3 brings more later). */
const CURRICULUM = "cambridge-primary";

export const NestIsReady = ({ nickname }: { nickname: string }) => (
  <>
    <Nickname>{nickname}</Nickname>'s nest is ready.
  </>
);

type AddChildProps = {
  /** The ID this child will get. Saving again after a lost reply doesn't add them twice. */
  id: string;
  /** Nobody is in the family yet, so there's nothing to go back to. */
  first: boolean;
  /** The parent asked for this, rather than found it open. */
  arriving: boolean;
  onPreview: (answers: ChildAnswers) => void;
  onSaved: (message: ReactNode) => Promise<void>;
  onCancel: () => void;
};

export function AddChild({ id, first, arriving, onPreview, onSaved, onCancel }: AddChildProps) {
  return (
    <>
      <LandHeading arriving={arriving}>
        {first ? "Tell us about your child" : "Who else will play?"}
      </LandHeading>
      <ChildForm
        onPreview={onPreview}
        onCancel={first ? undefined : onCancel}
        save={async (answers) => {
          const child = await api<FamilyChild>("/api/children", {
            method: "POST",
            json: { ...answers, id, curriculum: CURRICULUM },
          });
          await onSaved(<NestIsReady nickname={child.nickname} />);
        }}
      />
    </>
  );
}
