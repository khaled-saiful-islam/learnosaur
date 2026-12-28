import { act, render, screen } from "@testing-library/react";
import { afterAll, expect, test, vi } from "vitest";
import { App } from "../App";
import { AINA } from "../test/family";
import { fakeServer, me } from "../test/server";
import { onChangedHands, tellOtherTabs } from "./otherTabs";

const otherTab = new BroadcastChannel("learnosaur-changed-hands");
afterAll(() => {
  otherTab.close();
});

test("a tab tells the others, and not itself", async () => {
  const heardHere = vi.fn();
  const stop = onChangedHands(heardHere);
  const heardThere = new Promise((resolve) => {
    otherTab.onmessage = resolve;
  });
  tellOtherTabs();
  await heardThere;
  expect(heardHere).not.toHaveBeenCalled();
  stop();
});

test("a parent's page closes at once when another tab says the device changed hands", async () => {
  window.history.replaceState(null, "", "/parent");
  let answer = () => {};
  fakeServer({
    "GET /api/me": [
      me("parent"),
      () =>
        new Promise((resolve) => {
          answer = () => {
            resolve(me("device"));
          };
        }),
    ],
    "GET /api/children": { body: [AINA] },
  });
  render(<App />);
  expect(await screen.findByRole("button", { name: "Change details" })).toBeVisible();

  otherTab.postMessage(null);
  // Before the server has answered
  expect(await screen.findByText("Opening…")).toBeVisible();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
  act(() => {
    answer();
  });
  expect(await screen.findByLabelText("Your password")).toBeVisible();
});
