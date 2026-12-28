import { useMe } from "../../api/me";
import { useBecomeParent } from "../../api/useBecomeParent";
import { useForm } from "../../api/useForm";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { LandHeading } from "../../ui/LandHeading";
import { Notice } from "../../ui/Notice";
import { useStep } from "../../ui/route";
import { ForParents } from "../child-area/ChildPage";
import { ChildrenSignIn } from "../child-area/ChildrenSignIn";
import { AccountPage } from "./AccountPage";
import { ASK_FOR_EMAIL, isEmail, passwordProblem } from "./answers";
import { PasswordField } from "./PasswordField";

/** In the address, so the device's own Back button leads from the form to the nests. */
const PARENTS = "parents";

/**
 * On a device that knows the family, a child sees nests and nothing to type an email in (D-24). On
 * a new one the form is open, because nothing else can be done there yet.
 */
export function SignIn() {
  const { role } = useMe();
  const asked = useStep() === PARENTS;
  return (
    <AccountPage
      tab="Sign in"
      title="Welcome back"
      lead="Children go in with a PIN, and parents with a password."
      other={{ to: "/sign-up", label: "Create account" }}
      picture={<ChildrenSignIn />}
      place="nests"
    >
      {role === "guest" || asked ? (
        <ParentsForm arriving={asked} />
      ) : (
        <div className="flex max-lg:justify-center">
          <ForParents to={`/sign-in#${PARENTS}`} />
        </div>
      )}
    </AccountPage>
  );
}

function ParentsForm({ arriving }: { arriving: boolean }) {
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
    <>
      <LandHeading arriving={arriving}>Parents</LandHeading>
      <form noValidate onSubmit={submit} className="mt-4 grid gap-x-10 gap-y-6 lg:grid-cols-2">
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
    </>
  );
}
