import { act } from "@testing-library/react";
import { vi } from "vitest";

/** What happens when someone comes back to this tab or window. */
export const lookAgain = () => {
  act(() => {
    window.dispatchEvent(new Event("focus"));
  });
};

/** Another tab or app is in front for so long, and then somebody comes back. */
export function beAway(ms: number) {
  const now = Date.now();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  const clock = vi.spyOn(Date, "now").mockReturnValue(now + ms);
  hidden.mockReturnValue(false);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  clock.mockRestore();
  hidden.mockRestore();
}
