import { useState } from "react";
import { api } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { useForm } from "../../api/useForm";
import { useSave } from "../../api/useSave";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { LandHeading } from "../../ui/LandHeading";
import { Notice } from "../../ui/Notice";

export function YourAccount() {
  const refresh = useRefreshMe();
  const { problem, save } = useSave();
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
  const signOut = () =>
    save(async () => {
      await api("/api/auth/sign-out", { method: "POST" });
      await refresh();
    });
  return (
    <div key="look">
      <LandHeading arriving={deleting === "kept"}>Your account</LandHeading>
      {problem && <Notice>{problem.message}</Notice>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button onClick={() => void signOut()}>Sign out</Button>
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
    check: ({ password }) => ({ password: password ? undefined : "Type your password." }),
    send: async (json) => {
      await api("/api/account", { method: "DELETE", json });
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
