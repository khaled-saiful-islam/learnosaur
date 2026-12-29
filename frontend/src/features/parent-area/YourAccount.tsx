import { useState } from "react";
import { api } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { forgetNotes } from "../../api/notes";
import { tellOtherTabs } from "../../api/otherTabs";
import { useForm } from "../../api/useForm";
import { useSave } from "../../api/useSave";
import { Button } from "../../ui/Button";
import { LandHeading } from "../../ui/LandHeading";
import { Notice } from "../../ui/Notice";
import { goTo } from "../../ui/route";
import { passwordProblem } from "../accounts/answers";
import { PasswordField } from "../accounts/PasswordField";

export function YourAccount() {
  const refresh = useRefreshMe();
  const { problem, save } = useSave({ always: true });
  const [deleting, setDeleting] = useState<"no" | "asking" | "kept">("no");
  if (deleting === "asking") {
    return (
      <DeleteAccount
        onCancel={() => {
          setDeleting("kept");
        }}
      />
    );
  }
  // What they wrote goes first. The reply may get lost, and then the server has let them out already.
  const signOut = () =>
    save(async () => {
      forgetNotes();
      await api("/api/auth/sign-out", { method: "POST" });
      tellOtherTabs();
      await refresh();
      goTo("/sign-in");
    });
  const forget = () =>
    save(async () => {
      forgetNotes();
      await api("/api/device", { method: "DELETE" });
      tellOtherTabs();
      await refresh();
    });
  return (
    <div key="look">
      <LandHeading arriving={deleting === "kept"}>Your account</LandHeading>
      <p className="mt-2 max-w-[38rem]">
        After you sign out, nobody sees your children's names here. They can still play: they type
        their PIN. Isn't this your device? Then forget it, and their PINs stop working here too.
        Nothing is deleted.
      </p>
      {problem && <Notice>{problem.message}</Notice>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button always onClick={() => void signOut()}>
          Sign out
        </Button>
        <Button always onClick={() => void forget()}>
          Forget this device
        </Button>
        <Button
          onClick={() => {
            setDeleting("asking");
          }}
        >
          Delete account
        </Button>
      </div>
    </div>
  );
}

function DeleteAccount({ onCancel }: { onCancel: () => void }) {
  const refresh = useRefreshMe();
  const { answers, change, problemWith, failure, saving, submit } = useForm({
    start: { password: "" },
    check: ({ password }) => ({ password: passwordProblem(password) }),
    secret: "password",
    send: async (json) => {
      await api("/api/account", { method: "DELETE", json });
      forgetNotes();
      tellOtherTabs();
      await refresh();
    },
  });
  return (
    <form key="delete" noValidate onSubmit={submit} className="grid max-w-md gap-5">
      <LandHeading arriving>Delete your account?</LandHeading>
      <p>
        Your account, your children's nests and all their games and results are deleted from every
        device. You can't undo this.
      </p>
      <PasswordField
        value={answers.password}
        problem={problemWith("password")}
        onChange={(password) => {
          change({ password });
        }}
      />
      {failure && <Notice>{failure}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onCancel}>Keep my account</Button>
        <Button type="submit" look="danger">
          {saving ? "Deleting…" : "Delete everything"}
        </Button>
      </div>
    </form>
  );
}
