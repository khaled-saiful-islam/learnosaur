import { useState, type SubmitEvent } from "react";
import { api } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { useSave } from "../../api/useSave";
import { PaintedEgg } from "../../ui/art/Egg";
import { Nest } from "../../ui/art/Nest";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Notice } from "../../ui/Notice";
import { Tick } from "../../ui/Tick";
import { AccountPage } from "./AccountPage";
import { ASK_FOR_EMAIL, focusFirst, isEmail, newPasswordProblem } from "./answers";

const HATCHING_MS = 1300;

/** Long enough to see the egg hatch, or no time at all if the device asks for less movement. */
const watchItHatch = () => {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return new Promise((resolve) => setTimeout(resolve, still ? 0 : HATCHING_MS));
};

export function SignUp() {
  const refresh = useRefreshMe();
  const { saving, problem, save } = useSave();
  const [answers, setAnswers] = useState({ email: "", password: "", consent: false });
  const [sent, setSent] = useState(answers);
  const [checked, setChecked] = useState(false);
  const [hatched, setHatched] = useState(false);

  const problems = {
    email: isEmail(answers.email) ? undefined : ASK_FOR_EMAIL,
    password: newPasswordProblem(answers.password),
    consent: answers.consent ? undefined : "Tick this so we can create your account.",
  };
  const painted = Object.values(problems).filter((it) => !it).length;
  const shown: Partial<typeof problems> = checked ? problems : {};
  const refused = (field: "email" | "password") =>
    problem?.fields.includes(field) && sent[field] === answers[field]
      ? "We can't use this one. Change it and try again."
      : undefined;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    if (focusFirst(event.currentTarget, problems)) return;
    setSent(answers);
    void save(async () => {
      await api("/api/auth/sign-up", { method: "POST", json: answers });
      setHatched(true);
      await watchItHatch();
      await refresh();
    });
  }

  return (
    <AccountPage
      tab="Create an account"
      title="Practice games, made by you"
      lead="Create your account, add your children, then make their first game."
      other={{ to: "/sign-in", label: "Sign in" }}
      picture={
        <Nest>
          <PaintedEgg painted={painted} hatched={hatched} />
        </Nest>
      }
    >
      <form noValidate onSubmit={submit} className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <Field
          label="Your email"
          name="email"
          type="email"
          autoComplete="username"
          value={answers.email}
          problem={shown.email ?? refused("email")}
          onChange={(event) => {
            setAnswers({ ...answers, email: event.target.value });
          }}
        />
        <Field
          label="Choose a password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters. Keep it safe: we can't reset it yet."
          value={answers.password}
          problem={shown.password ?? refused("password")}
          onChange={(event) => {
            setAnswers({ ...answers, password: event.target.value });
          }}
        />
        <Tick
          name="consent"
          checked={answers.consent}
          problem={shown.consent}
          onChange={(event) => {
            setAnswers({ ...answers, consent: event.target.checked });
          }}
        >
          I'm their parent or guardian. Learnosaur may keep each child's nickname, year, curriculum,
          avatar, PIN and game results. I can delete them at any time.
        </Tick>
        <div className="grid content-start justify-items-start gap-4">
          {problem && <Notice>{problem.message}</Notice>}
          <Button type="submit" look="main" aria-disabled={saving}>
            {saving ? "Creating your account…" : "Create account"}
          </Button>
        </div>
      </form>
    </AccountPage>
  );
}
