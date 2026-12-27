import { Component, type ReactNode } from "react";
import { OUR_FAULT } from "../api/client";
import { Failed } from "./Moments";

type CatchCrashProps = { children: ReactNode };

/** If a page can't be drawn, say so. Without this, React leaves nothing on the screen at all. */
export class CatchCrash extends Component<CatchCrashProps, { crashed: boolean }> {
  override state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  override render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <Failed
        problem={OUR_FAULT}
        tryAgain={() => {
          // From the start: there may be a new version of the app without this fault.
          window.location.reload();
        }}
      />
    );
  }
}
