import { useState, type SubmitEvent } from "react";
import { api } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { useSave } from "../../api/useSave";
import { Trike } from "../../ui/art/Trike";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Notice } from "../../ui/Notice";
import { AccountPage } from "./AccountPage";
import { ASK_FOR_EMAIL, focusFirst, isEmail } from "./answers";

export function SignIn() {
  const refresh = useRefreshMe();
  const { saving, problem, save } = useSave();
  const [answers, setAnswers] = useState({ email: "", password: "" });
  const [checked, setChecked] = useState(false);

  const problems = {
    email: isEmail(answers.email) ? undefined : ASK_FOR_EMAIL,
    password: answers.password ? undefined : "Type your password.",
  };
  const shown: Partial<typeof problems> = checked ? problems : {};

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    if (focusFirst(event.currentTarget, problems)) return;
    void save(async () => {
      await api("/api/auth/sign-in", { method: "POST", json: answers });
      await refresh();
    });
  }

  return (
    <AccountPage
      tab="Sign in"
      title="Welcome back"
      lead="Sign in to see your children's nests."
      other={{ to: "/sign-up", label: "Create account" }}
      picture={<Trike />}
    >
      <form noValidate onSubmit={submit} className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <Field
          label="Your email"
          name="email"
          type="email"
          autoComplete="username"
          value={answers.email}
          problem={shown.email}
          onChange={(event) => {
            setAnswers({ ...answers, email: event.target.value });
          }}
        />
        <Field
          label="Your password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={answers.password}
          problem={shown.password}
          onChange={(event) => {
            setAnswers({ ...answers, password: event.target.value });
          }}
        />
        <div className="grid content-start justify-items-start gap-4 lg:col-span-2">
          {problem && <Notice>{problem.message}</Notice>}
          <Button type="submit" look="main" aria-disabled={saving}>
            {saving ? "Signing in…" : "Sign in"}
          </Button>
        </div>
      </form>
    </AccountPage>
  );
}
