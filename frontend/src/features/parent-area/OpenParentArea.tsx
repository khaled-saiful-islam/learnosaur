import { api } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { useForm } from "../../api/useForm";
import { Trike } from "../../ui/art/dinosaurs/Trike";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { Link } from "../../ui/route";
import { AccountPage } from "../accounts/AccountPage";
import { PasswordField } from "../accounts/PasswordField";

/** The way back from the children's area. The device knows the family, so the password is enough. */
export function OpenParentArea() {
  const refresh = useRefreshMe();
  const { answers, change, problemWith, failure, saving, submit } = useForm({
    start: { password: "" },
    check: ({ password }) => ({ password: password ? undefined : "Type your password." }),
    secret: "password",
    send: async (json) => {
      await api("/api/parent-session", { method: "POST", json });
      await refresh();
    },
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
            to="/sign-in"
            className="grid min-h-12 place-items-center underline decoration-2 underline-offset-4"
          >
            Use another account
          </Link>
        </div>
      </form>
    </AccountPage>
  );
}
