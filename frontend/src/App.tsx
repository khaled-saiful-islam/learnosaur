import type { ReactNode } from "react";
import { MeProvider, useMe, type Me } from "./api/me";
import { SignIn } from "./features/accounts/SignIn";
import { SignUp } from "./features/accounts/SignUp";
import { ParentHome } from "./features/parent-area/ParentHome";
import { BusyProvider } from "./ui/Busy";
import { Button } from "./ui/Button";
import { Logo } from "./ui/Logo";
import { Notice } from "./ui/Notice";
import { Redirect, usePath } from "./ui/route";

/** Hiding a page isn't what protects it: the server checks every request. */
const PAGES: Record<string, { parentsOnly: boolean; page: ReactNode }> = {
  "/sign-up": { parentsOnly: false, page: <SignUp /> },
  "/sign-in": { parentsOnly: false, page: <SignIn /> },
  "/parent": { parentsOnly: true, page: <ParentHome /> },
};

/** Where each person starts, and where they go from a page that isn't for them. */
const START: Record<Me["role"], string> = {
  guest: "/sign-up",
  device: "/sign-in",
  child: "/sign-in",
  parent: "/parent",
};

function CurrentPage() {
  const { role } = useMe();
  const found = PAGES[usePath()];
  if (!found) return <Redirect to={START[role]} />;
  if (found.parentsOnly === (role === "parent")) return found.page;
  return <Redirect to={found.parentsOnly ? "/sign-in" : START.parent} />;
}

const Waiting = () => (
  <main className="grid min-h-dvh place-items-center">
    <div role="status" className="grid justify-items-center gap-3">
      <Logo />
      <p className="animate-late">Opening…</p>
    </div>
  </main>
);

const Failed = ({ problem, tryAgain }: { problem: string; tryAgain: () => void }) => (
  <main className="gutter grid min-h-dvh place-content-center justify-items-center gap-5 text-center">
    <Logo />
    <Notice>{problem}</Notice>
    <Button look="main" onClick={tryAgain}>
      Try again
    </Button>
  </main>
);

export const App = () => (
  <BusyProvider>
    <MeProvider
      waiting={<Waiting />}
      failed={(problem, tryAgain) => <Failed problem={problem} tryAgain={tryAgain} />}
    >
      <CurrentPage />
    </MeProvider>
  </BusyProvider>
);
