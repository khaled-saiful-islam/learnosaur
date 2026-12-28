import { useSave } from "../../api/useSave";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { Nickname } from "./ChildNest";

type DeleteChildProps = { nickname: string; remove: () => Promise<void>; onCancel: () => void };

export function DeleteChild({ nickname, remove, onCancel }: DeleteChildProps) {
  const { saving, problem, save } = useSave();
  return (
    <div className="mt-3 grid justify-items-start gap-5">
      <p>
        Their nest, stars and results are deleted from every device. You can't undo this. Your games
        stay.
      </p>
      {problem && <Notice>{problem.message}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onCancel}>
          Keep <Nickname>{nickname}</Nickname>
        </Button>
        <Button look="danger" onClick={() => void save(remove)}>
          {saving ? (
            "Deleting…"
          ) : (
            <>
              Delete <Nickname>{nickname}</Nickname>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
