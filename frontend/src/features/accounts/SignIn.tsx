import { useBecomeParent } from "../../api/useBecomeParent";
import { useForm } from "../../api/useForm";
import { PaintedEgg } from "../../ui/art/Egg";
import { Nest } from "../../ui/art/Nest";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Notice } from "../../ui/Notice";
import { ASK_FOR_EMAIL, isEmail, passwordProblem } from "./answers";
import { FrontDoor, Instead } from "./FrontDoor";
import { PasswordField } from "./PasswordField";

/** The parents' way in, and the first page on a new device. It shows no child's name (D-31). */
export function SignIn() {
  const becomeParent = useBecomeParent();
  const { answers, change, problems, problemWith, failure, saving, submit } = useForm({
    start: { email: "", password: "" },
    check: ({ email, password }) => ({
      email: isEmail(email) ? undefined : ASK_FOR_EMAIL,
      password: passwordProblem(password),
    }),
    secret: "password",
    send: (json) => becomeParent("/api/auth/sign-in", json),
  });
  return (
    <FrontDoor
      who="parents"
      tab="Sign in"
      title="Sign in"
      welcome="Practice games, made by you"
      picture={
        <Nest>
          <PaintedEgg
            painted={(problems.email ? 0 : 1) + (problems.password ? 0 : 2)}
            hatched={false}
          />
        </Nest>
      }
    >
      <form noValidate onSubmit={submit} className="mt-6 grid gap-y-5 @[54rem]:gap-y-7">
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
          value={answers.password}
          problem={problemWith("password")}
          onChange={(password) => {
            change({ password });
          }}
        />
        {failure && <Notice>{failure}</Notice>}
        <Button type="submit" look="main">
          {saving ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <Instead ask="New here?" to="/sign-up" label="Create an account" />
    </FrontDoor>
  );
}
