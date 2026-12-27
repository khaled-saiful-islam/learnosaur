import { useForm } from "../../api/useForm";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Notice } from "../../ui/Notice";
import { pinProblem, PIN_FIELD } from "./pin";

type NewPinProps = { save: (pin: string) => Promise<void>; onCancel: () => void };

export function NewPin({ save, onCancel }: NewPinProps) {
  const { answers, change, problemWith, failure, saving, submit } = useForm({
    start: { pin: "" },
    check: ({ pin }) => ({ pin: pinProblem(pin) }),
    send: ({ pin }) => save(pin),
  });
  return (
    <form noValidate onSubmit={submit} className="mt-5 grid max-w-md gap-5">
      <Field
        label="New PIN"
        hint="4 digits. The old PIN stops working straight away, and anyone using it is sent out."
        {...PIN_FIELD}
        value={answers.pin}
        problem={problemWith("pin")}
        onChange={(event) => {
          change({ pin: event.target.value });
        }}
      />
      {failure && <Notice>{failure}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" look="main">
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
