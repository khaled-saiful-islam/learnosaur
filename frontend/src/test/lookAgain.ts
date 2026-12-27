import { act } from "@testing-library/react";

/** What happens when someone comes back to this tab or window. */
export const lookAgain = () => {
  act(() => {
    window.dispatchEvent(new Event("focus"));
  });
};
