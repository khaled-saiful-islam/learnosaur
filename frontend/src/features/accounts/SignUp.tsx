import { useState } from "react";
import { api } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { useForm } from "../../api/useForm";
import { PaintedEgg } from "../../ui/art/Egg";
import { Nest } from "../../ui/art/Nest";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Notice } from "../../ui/Notice";
import { prefersStillness } from "../../ui/stillness";
import { Tick } from "../../ui/Tick";
import { AccountPage } from "./AccountPage";
import { ASK_FOR_EMAIL, isEmail, newPasswordProblem } from "./answers";
import { PasswordField } from "./PasswordField";

const HATCHING_MS = 1300;

/** Long enough to see the egg hatch, or no time at all if the device asks for less movement. */
const watchItHatch = () =>
  new Promise((resolve) => setTimeout(resolve, prefersStillness() ? 0 : HATCHING_MS));

export function SignUp() {
  const refresh = useRefreshMe();
  const [hatched, setHatched] = useState(false);
  const { answers, change, problems, problemWith, failure, saving, submit } = useForm({
    start: { email: "", password: "", consent: false },
    check: ({ email, password, consent }) => ({
      email: isEmail(email) ? undefined : ASK_FOR_EMAIL,
      password: newPasswordProblem(password),
      consent: consent ? undefined : "Tick this so we can create your account.",
    }),
    send: async (json) => {
      await api("/api/auth/sign-up", { method: "POST", json });
      setHatched(true);
      await watchItHatch();
      await refresh();
    },
  });
  const painted = Object.values(problems).filter((it) => !it).length;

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
          problem={problemWith("email")}
          onChange={(event) => {
            change({ email: event.target.value });
          }}
        />
        <PasswordField
          label="Choose a password"
          autoComplete="new-password"
          hint="At least 8 characters. Keep it safe: we can't reset it yet."
          refusal="Type a password of your own. You'll need to type it each time you come back from the children's area."
          value={answers.password}
          problem={problemWith("password")}
          onChange={(password) => {
            change({ password });
          }}
        />
        <Tick
          name="consent"
          checked={answers.consent}
          problem={problemWith("consent")}
          onChange={(event) => {
            change({ consent: event.target.checked });
          }}
        >
          I'm their parent or guardian. Learnosaur may keep each child's nickname, year, curriculum,
          avatar, PIN and game results. I can delete them at any time.
        </Tick>
        <div className="grid content-start justify-items-start gap-4">
          {failure && <Notice>{failure}</Notice>}
          <Button type="submit" look="main">
            {saving ? "Creating your account…" : "Create account"}
          </Button>
        </div>
      </form>
    </AccountPage>
  );
}
