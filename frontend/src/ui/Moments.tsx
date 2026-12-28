import type { ReactNode } from "react";
import { Button } from "./Button";
import { Logo } from "./Logo";
import { Notice } from "./Notice";

/** A whole page, while something is on its way. */
export const Waiting = () => (
  <main className="grid min-h-dvh place-items-center">
    <div role="status" className="grid justify-items-center gap-3">
      <Logo />
      <p className="animate-late">Opening…</p>
    </div>
  </main>
);

type FailedProps = {
  problem: string;
  tryAgain: () => void;
  /** Another way out, where trying again may not help */ leave?: ReactNode;
};

/** A whole page, when it never came. */
export const Failed = ({ problem, tryAgain, leave }: FailedProps) => (
  <main className="gutter grid min-h-dvh place-content-center justify-items-center gap-5 text-center">
    <Logo />
    <Notice>{problem}</Notice>
    <Button look="main" onClick={tryAgain}>
      Try again
    </Button>
    {leave}
  </main>
);
