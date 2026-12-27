import { useBecomeParent } from "../../api/useBecomeParent";
import { useForm } from "../../api/useForm";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Notice } from "../../ui/Notice";
import { ChildrenSignIn } from "../child-area/ChildrenSignIn";
import { AccountPage } from "./AccountPage";
import { ASK_FOR_EMAIL, isEmail, passwordProblem } from "./answers";
import { PasswordField } from "./PasswordField";

export function SignIn() {
  const becomeParent = useBecomeParent();
  const { answers, change, problemWith, failure, saving, submit } = useForm({
    start: { email: "", password: "" },
    check: ({ email, password }) => ({
      email: isEmail(email) ? undefined : ASK_FOR_EMAIL,
      password: passwordProblem(password),
    }),
    secret: "password",
    send: (json) => becomeParent("/api/auth/sign-in", json),
  });

  return (
    <AccountPage
      tab="Sign in"
      title="Welcome back"
      lead="Children go in with a PIN, and parents with a password."
      other={{ to: "/sign-up", label: "Create account" }}
      picture={<ChildrenSignIn />}
      place="nests"
    >
      <h2 className="mb-4 text-[clamp(1.625rem,3vw,2.25rem)]">Parents</h2>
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
          value={answers.password}
          problem={problemWith("password")}
          onChange={(password) => {
            change({ password });
          }}
        />
        <div className="grid content-start justify-items-start gap-4 lg:col-span-2">
          {failure && <Notice>{failure}</Notice>}
          <Button type="submit" look="main">
            {saving ? "Signing in…" : "Sign in"}
          </Button>
        </div>
      </form>
    </AccountPage>
  );
}
