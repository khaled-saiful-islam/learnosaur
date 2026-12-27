import { api } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { useForm } from "../../api/useForm";
import { Trike } from "../../ui/art/dinosaurs/Trike";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Notice } from "../../ui/Notice";
import { AccountPage } from "./AccountPage";
import { ASK_FOR_EMAIL, isEmail } from "./answers";

export function SignIn() {
  const refresh = useRefreshMe();
  const { answers, change, problemWith, failure, saving, submit } = useForm({
    start: { email: "", password: "" },
    check: ({ email, password }) => ({
      email: isEmail(email) ? undefined : ASK_FOR_EMAIL,
      password: password ? undefined : "Type your password.",
    }),
    send: async (json) => {
      await api("/api/auth/sign-in", { method: "POST", json });
      await refresh();
    },
  });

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
          problem={problemWith("email")}
          onChange={(event) => {
            change({ email: event.target.value });
          }}
        />
        <Field
          label="Your password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={answers.password}
          problem={problemWith("password")}
          onChange={(event) => {
            change({ password: event.target.value });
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
