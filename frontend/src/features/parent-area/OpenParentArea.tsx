import { useBecomeParent } from "../../api/useBecomeParent";
import { useForm } from "../../api/useForm";
import { Trike } from "../../ui/art/dinosaurs/Trike";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { Link } from "../../ui/route";
import { AccountPage } from "../accounts/AccountPage";
import { passwordProblem } from "../accounts/answers";
import { PasswordField } from "../accounts/PasswordField";

/** The way back from the children's area. The device knows the family, so the password is enough. */
export function OpenParentArea() {
  const becomeParent = useBecomeParent();
  const { answers, change, problemWith, failure, saving, submit } = useForm({
    start: { password: "" },
    check: ({ password }) => ({ password: passwordProblem(password) }),
    secret: "password",
    send: (json) => becomeParent("/api/parent-session", json),
  });
  return (
    <AccountPage
      tab="For parents"
      title="For parents"
      lead="Type your password to see your nests."
      other={{ to: "/play", label: "Children's area" }}
      picture={<Trike />}
    >
      <form noValidate onSubmit={submit} className="grid max-w-xl gap-6">
        <PasswordField
          value={answers.password}
          problem={problemWith("password")}
          onChange={(password) => {
            change({ password });
          }}
        />
        {failure && <Notice>{failure}</Notice>}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Button type="submit" look="main">
            {saving ? "Opening…" : "Open"}
          </Button>
          <Link
            to="/sign-in#parents"
            className="grid min-h-12 place-items-center underline decoration-2 underline-offset-4"
          >
            Use another account
          </Link>
        </div>
      </form>
    </AccountPage>
  );
}
