import { useForm } from "../../api/useForm";
import { DINOSAURS, type AvatarName } from "../../ui/art/Avatar";
import { Button } from "../../ui/Button";
import { Choices } from "../../ui/Choices";
import { Field } from "../../ui/Field";
import { Notice } from "../../ui/Notice";
import { pinProblem, PIN_FIELD } from "./pin";
import type { FamilyChild } from "./useChildren";
import { YEARS } from "./years";

export type ChildAnswers = {
  nickname: string;
  avatar: AvatarName | null;
  year: number | null;
  pin: string;
};

const LONGEST_NICKNAME = 30;
const YEAR_CHOICES = YEARS.map((year) => ({ value: year, label: String(year) }));
const AVATARS = (Object.keys(DINOSAURS) as AvatarName[]).map((name) => ({
  value: name,
  label: DINOSAURS[name].called,
  picture: DINOSAURS[name].picture,
}));

function nicknameProblem(nickname: string) {
  const { length } = Array.from(nickname.trim());
  if (length === 0) return "Type a nickname.";
  if (length > LONGEST_NICKNAME) return "Use 30 letters or fewer.";
  return undefined;
}

type ChildFormProps = {
  /** Leave out to add a new child. */
  child?: FamilyChild;
  save: (answers: ChildAnswers, changes: Partial<ChildAnswers>) => Promise<void>;
  /** Called with every change, so the nest above can show it. */
  onPreview: (answers: ChildAnswers) => void;
  onCancel?: (() => void) | undefined;
};

export function ChildForm({ child, save, onPreview, onCancel }: ChildFormProps) {
  const { answers, change, problemWith, failure, saving, submit } = useForm<ChildAnswers>({
    start: {
      nickname: child?.nickname ?? "",
      avatar: child?.avatar ?? null,
      year: child?.year ?? null,
      pin: "",
    },
    check: ({ nickname, avatar, year, pin }) => ({
      nickname: nicknameProblem(nickname),
      avatar: avatar ? undefined : "Choose a dinosaur.",
      year: year ? undefined : "Choose a year.",
      pin: child ? undefined : pinProblem(pin),
    }),
    send: save,
    onChange: onPreview,
  });
  return (
    <form noValidate onSubmit={submit} className="mt-5 grid gap-x-12 gap-y-6 lg:grid-cols-2">
      <div className="grid content-start gap-6">
        <Field
          label="Nickname"
          name="nickname"
          autoComplete="off"
          dir="auto"
          hint="A first name or pet name is enough."
          value={answers.nickname}
          problem={problemWith("nickname")}
          onChange={(event) => {
            change({ nickname: event.target.value });
          }}
        />
        <Choices
          legend="Dinosaur"
          name="avatar"
          choices={AVATARS}
          value={answers.avatar}
          problem={problemWith("avatar")}
          onChange={(avatar) => {
            change({ avatar });
          }}
        />
      </div>
      <div className="grid content-start gap-6">
        <div>
          <Choices
            legend="Year at school"
            name="year"
            choices={YEAR_CHOICES}
            value={answers.year}
            problem={problemWith("year")}
            onChange={(year) => {
              change({ year });
            }}
          />
          <p className="mt-2">
            {child
              ? "You can change this any time. Earlier games and results stay."
              : "Games follow Cambridge Primary, Years 1 to 6."}
          </p>
        </div>
        {!child && (
          <Field
            label="PIN"
            hint="4 digits. Your child types this to open their nest."
            {...PIN_FIELD}
            value={answers.pin}
            problem={problemWith("pin")}
            onChange={(event) => {
              change({ pin: event.target.value });
            }}
          />
        )}
        {failure && <Notice>{failure}</Notice>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" look="main">
            {saving ? "Saving…" : "Save"}
          </Button>
          {onCancel && <Button onClick={onCancel}>Cancel</Button>}
        </div>
      </div>
    </form>
  );
}
