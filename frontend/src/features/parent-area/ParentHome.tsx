import { api } from "../../api/client";
import { useRefreshMe } from "../../api/me";
import { useSave } from "../../api/useSave";
import { Scenery } from "../../ui/art/Scenery";
import { Button } from "../../ui/Button";
import { Logo } from "../../ui/Logo";
import { Notice } from "../../ui/Notice";
import { PageHeading } from "../../ui/Page";

/** Only a place to land after signing in. Task 7 puts the children's nests here. */
export function ParentHome() {
  const refresh = useRefreshMe();
  const { saving, problem, save } = useSave();
  const signOut = () =>
    save(async () => {
      await api("/api/auth/sign-out", { method: "POST" });
      await refresh();
    });
  return (
    <main className="relative isolate min-h-dvh overflow-clip">
      <Scenery />
      <header className="gutter flex flex-wrap items-center justify-between gap-3 py-3.5">
        <Logo />
        <Button aria-disabled={saving} onClick={() => void signOut()}>
          Sign out
        </Button>
      </header>
      <div className="gutter grid justify-items-center gap-3 pt-6 text-center">
        <PageHeading tab="Home">You're signed in</PageHeading>
        <p className="text-[1.1875rem]">Adding your children comes next.</p>
        {problem && <Notice>{problem.message}</Notice>}
      </div>
    </main>
  );
}
