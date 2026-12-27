import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { AINA, DANISH } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { fakeServer, me, type Sent } from "../../test/server";

const LIST = "GET /api/device/children";
const ENTER = "POST /api/child-session";
const WRONG = { status: 401, body: { detail: "Not quite. Try again." } };
const OPEN = { status: 204 };
const HOME = { "GET /api/child/home": { body: { nickname: "Aina", avatar: "trike", games: [] } } };

const nest = (name: string) => screen.findByRole("button", { name });
const eggs = () => screen.getByRole("status", { name: "PIN" }).textContent;

beforeEach(() => {
  window.history.replaceState(null, "", "/play");
});
afterEach(() => {
  vi.useRealTimers();
});

/** Open the children's area on a device that belongs to a family. */
function openPlay(routes: Parameters<typeof fakeServer>[0] = {}) {
  const sent = fakeServer({
    "GET /api/me": me("device"),
    [LIST]: { body: [AINA, DANISH] },
    ...routes,
  });
  render(<App />);
  return { sent, user: userEvent.setup() };
}

/** An answer that arrives only when the test says so. */
function later(reply: { status?: number; body?: unknown }) {
  let arrive = () => {};
  const waiting = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  return { answer: () => waiting.then(() => reply), arrive };
}

const pinsSent = (sent: Sent[]) => sent.filter(({ route }) => route === ENTER);

/** Choose Aina, and tap the numbers of a PIN. */
async function tapPin(user: ReturnType<typeof userEvent.setup>, pin = "1234") {
  await user.click(await nest("Aina"));
  for (const digit of pin) await user.click(screen.getByRole("button", { name: digit }));
}

test("a device where no parent has signed in shows no names", async () => {
  const { sent } = openPlay({ "GET /api/me": me("guest") });
  expect(await screen.findByRole("heading", { name: "Ask your parent to sign in" })).toHaveFocus();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
  expect(sent.map(({ route }) => route)).toEqual(["GET /api/me"]);
  expect(screen.getByRole("link", { name: "For parents" })).toHaveAttribute("href", "/sign-in");
});

test("a linked device opens on who's playing", async () => {
  window.history.replaceState(null, "", "/");
  openPlay();
  const aina = await nest("Aina");
  expect(within(aina).getByTestId("avatar")).toHaveAttribute("data-avatar", "trike");
  expect(await nest("Danish")).toBeInTheDocument();
  expect(screen.queryByText(/Year/)).not.toBeInTheDocument();
  expect(window.location.pathname).toBe("/play");
});

test("a family without children is told what to do", async () => {
  openPlay({ [LIST]: { body: [] } });
  expect(await screen.findByText("Ask your parent to add you.")).toBeInTheDocument();
});

test("the right PIN opens that child's own dashboard", async () => {
  const { sent, user } = openPlay({
    "GET /api/me": [me("device"), me("child")],
    [ENTER]: OPEN,
    ...HOME,
  });
  await tapPin(user);
  expect(await screen.findByRole("heading", { name: "Hi Aina!" })).toHaveFocus();
  expect(sent).toContainEqual({ route: ENTER, body: { child_id: "a1", pin: "1234" } });
  expect(screen.getByText("No games yet. Your parent can make one for you.")).toBeInTheDocument();
});

test("the PIN can be typed on a keyboard, and corrected", async () => {
  const { sent, user } = openPlay({ [ENTER]: WRONG });
  await user.click(await nest("Danish"));
  expect(screen.getByRole("heading", { name: "Hi Danish!" })).toHaveFocus();
  expect(eggs()).toBe("0 of 4");
  await user.keyboard("12x");
  expect(eggs()).toBe("2 of 4");
  await user.keyboard("{Backspace}");
  expect(eggs()).toBe("1 of 4");
  await user.keyboard("567");
  await waitFor(() => {
    expect(sent).toContainEqual({ route: ENTER, body: { child_id: "d2", pin: "1567" } });
  });
});

test("a wrong PIN says so and clears the pad", async () => {
  const { sent, user } = openPlay({ [ENTER]: WRONG });
  await tapPin(user, "0000");
  expect(await screen.findByRole("alert")).toHaveTextContent("Not quite. Try again.");
  expect(eggs()).toBe("0 of 4");
  expect(screen.queryByText("0000")).not.toBeInTheDocument();
  await user.keyboard("1234");
  await waitFor(() => {
    expect(sent.filter(({ route }) => route === ENTER)).toHaveLength(2);
  });
});

test("a PIN is sent once, however fast the taps are", async () => {
  let answer = () => {};
  const slow = new Promise<void>((resolve) => {
    answer = resolve;
  });
  const { sent, user } = openPlay({ [ENTER]: () => slow.then(() => WRONG) });
  await user.click(await nest("Aina"));
  for (const key of ["1", "2", "3", "4", "5", "6", "Backspace", "4"])
    fireEvent.keyDown(window, { key });
  answer();
  await screen.findByRole("alert");
  expect(sent.filter(({ route }) => route === ENTER)).toEqual([
    { route: ENTER, body: { child_id: "a1", pin: "1234" } },
  ]);
});

const PAUSED = { status: 429, body: { detail: "Too many tries. Wait 1 minute." } };
const FOR_A_MINUTE = { headers: { "Retry-After": "60" } };

/** The same as openPlay, with a clock that the test can move. */
function openPlayWithClock(routes: Parameters<typeof fakeServer>[0]) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const { sent } = openPlay(routes);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
  const wait = (seconds: number) => {
    act(() => {
      vi.advanceTimersByTime(seconds * 1000);
    });
  };
  return { sent, user, wait };
}

test.each([
  ["the fifth wrong try", { ...WRONG, ...FOR_A_MINUTE }],
  ["a try during a pause", { ...PAUSED, ...FOR_A_MINUTE }],
])("after %s, the pad counts down and then works", async (_, paused) => {
  const { sent, user, wait } = openPlayWithClock({ [ENTER]: paused });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /^Too many tries. Wait (60|59) seconds.$/,
  );
  await user.keyboard("1234");
  await user.click(screen.getByRole("button", { name: "1" }));
  expect(pinsSent(sent)).toHaveLength(1);
  expect(eggs()).toBe("0 of 4");
  wait(30);
  expect(screen.getByRole("timer")).toHaveTextContent(/^(30|29) seconds$/);
  wait(31);
  expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("You can try again now.");
  await user.keyboard("1234");
  expect(pinsSent(sent)).toHaveLength(2);
});

test("a countdown is read out once, not every second", async () => {
  const { user } = openPlayWithClock({ [ENTER]: { ...PAUSED, ...FOR_A_MINUTE } });
  await tapPin(user);
  const alert = await screen.findByRole("alert");
  const number = within(alert).getByRole("timer");
  expect(number).toHaveAttribute("aria-live", "off");
  expect(number).toHaveTextContent(/^\d+ seconds$/);
});

test("a countdown is right after the device has slept", async () => {
  const { user, wait } = openPlayWithClock({ [ENTER]: { ...PAUSED, ...FOR_A_MINUTE } });
  await tapPin(user);
  await screen.findByRole("timer");
  // Timers stand still while a device sleeps. The clock doesn't.
  vi.setSystemTime(Date.now() + 40_000);
  wait(1);
  expect(screen.getByRole("timer")).toHaveTextContent(/^(19|18) seconds$/);
  vi.setSystemTime(Date.now() + 40_000);
  wait(1);
  expect(screen.queryByRole("timer")).not.toBeInTheDocument();
});

test("a countdown goes on when someone sets the device's clock back", async () => {
  const { user, wait } = openPlayWithClock({ [ENTER]: { ...PAUSED, ...FOR_A_MINUTE } });
  await tapPin(user);
  await screen.findByRole("timer");
  vi.setSystemTime(Date.now() - 3_600_000);
  wait(20);
  expect(screen.getByRole("timer")).toHaveTextContent(/^(40|39) seconds$/);
});

test("a countdown ends with 1 second, not 1 seconds", async () => {
  const { user } = openPlayWithClock({ [ENTER]: { ...PAUSED, headers: { "Retry-After": "1" } } });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent(/^Too many tries. Wait 1 second.$/);
});

test("a pause without a time still says what's wrong", async () => {
  const { user } = openPlay({ [ENTER]: PAUSED });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many tries. Wait 1 minute.");
});

test("a key held down counts once", async () => {
  const { sent, user } = openPlay();
  await user.click(await nest("Aina"));
  fireEvent.keyDown(window, { key: "1" });
  for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: "1", repeat: true });
  expect(eggs()).toBe("1 of 4");
  expect(pinsSent(sent)).toEqual([]);
});

test("Enter and Space press the key that has focus, once", async () => {
  const { sent, user } = openPlay({ [ENTER]: WRONG });
  await user.click(await nest("Aina"));
  screen.getByRole("button", { name: "7" }).focus();
  await user.keyboard("{Enter}");
  expect(eggs()).toBe("1 of 4");
  await user.keyboard(" ");
  expect(eggs()).toBe("2 of 4");
  await user.keyboard("12");
  await waitFor(() => {
    expect(pinsSent(sent)).toEqual([{ route: ENTER, body: { child_id: "a1", pin: "7712" } }]);
  });
});

test("numbers tapped straight after a wrong PIN aren't lost", async () => {
  const slow = later(me("device"));
  const { user } = openPlay({ "GET /api/me": [me("device"), slow.answer], [ENTER]: WRONG });
  await tapPin(user, "0000");
  await screen.findByRole("alert");
  await user.keyboard("12");
  expect(eggs()).toBe("2 of 4");
  slow.arrive();
});

test("Back while the PIN is being checked doesn't go too far", async () => {
  window.history.replaceState(null, "", "/parent");
  window.history.pushState({ inside: true }, "", "/play");
  const slow = later(OPEN);
  const { user } = openPlay({
    "GET /api/me": [me("device"), me("child")],
    [ENTER]: slow.answer,
    ...HOME,
  });
  await tapPin(user);
  window.history.back();
  expect(await screen.findByRole("heading", { name: "Who's playing?" })).toBeInTheDocument();
  expect(screen.getByText("Opening…")).toHaveRole("status");
  slow.arrive();
  expect(await screen.findByText(/No games yet/)).toBeInTheDocument();
  // Going back takes the browser a moment.
  await new Promise((done) => setTimeout(done, 50));
  expect(window.location.pathname).toBe("/play");
  expect(screen.getByRole("heading", { name: "Hi Aina!" })).toBeInTheDocument();
});

test("while one PIN is being checked, a new one can't get stuck", async () => {
  const slow = later(WRONG);
  const { user } = openPlay({ [ENTER]: slow.answer });
  await tapPin(user);
  window.history.back();
  await screen.findByRole("heading", { name: "Who's playing?" });
  window.history.forward();
  await screen.findByRole("heading", { name: "Hi Aina!" });
  for (const key of "5678") fireEvent.keyDown(window, { key });
  expect(eggs()).toBe("0 of 4");
  expect(await screen.findByText("Opening…")).toBeInTheDocument();
  slow.arrive();
  expect(await screen.findByText("Type your PIN.")).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "5" });
  await waitFor(() => {
    expect(eggs()).toBe("1 of 4");
  });
});

test("a slow reply says that it's on its way", async () => {
  const slow = later({ status: 204 });
  const { user } = openPlay({
    "GET /api/me": [me("device"), me("child")],
    [ENTER]: slow.answer,
    ...HOME,
  });
  await tapPin(user);
  expect(screen.getByText("Opening…")).toHaveRole("status");
  expect(screen.queryByText("Type your PIN.")).not.toBeInTheDocument();
  slow.arrive();
  expect(await screen.findByText(/No games yet/)).toBeInTheDocument();
});

test("a PIN that can't be sent says so, and can be typed again", async () => {
  const { sent, user } = openPlay({
    "GET /api/me": [me("device"), me("child")],
    [ENTER]: [
      () => {
        throw new TypeError("Failed to fetch");
      },
      OPEN,
    ],
    ...HOME,
  });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("We can't reach Learnosaur");
  expect(eggs()).toBe("0 of 4");
  await user.keyboard("1234");
  expect(await screen.findByRole("heading", { name: "Hi Aina!" })).toHaveFocus();
  expect(await screen.findByText(/No games yet/)).toBeInTheDocument();
  expect(pinsSent(sent)).toHaveLength(2);
});

test("a right PIN still counts when the connection breaks just after it", async () => {
  const { sent, user } = openPlay({
    "GET /api/me": [me("device"), { status: 502 }, me("child")],
    [ENTER]: OPEN,
    ...HOME,
  });
  await tapPin(user);
  await user.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/No games yet/)).toBeInTheDocument();
  expect(pinsSent(sent)).toHaveLength(1);
});

test("going back from the PIN pad shows everyone again", async () => {
  const { user } = openPlay();
  await user.click(await nest("Aina"));
  await user.click(screen.getByRole("button", { name: "Back" }));
  expect(await nest("Danish")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Who's playing?" })).toHaveFocus();
});

test("a child who was deleted a moment ago can go back", async () => {
  const { user } = openPlay({
    [LIST]: [{ body: [AINA, DANISH] }, { body: [DANISH] }],
    [ENTER]: { status: 404, body: { detail: "We can't find that child." } },
  });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("We can't find that child.");
  await user.click(screen.getByRole("button", { name: "Back" }));
  await waitFor(() => {
    expect(screen.queryByText("Aina")).not.toBeInTheDocument();
  });
});

test("a child deleted in another tab can't be chosen any more", async () => {
  const { user } = openPlay({ [LIST]: [{ body: [AINA, DANISH] }, { body: [DANISH] }] });
  await user.click(await nest("Aina"));
  lookAgain();
  expect(await screen.findByRole("heading", { name: "Who's playing?" })).toHaveFocus();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
});

test("a new name from another tab shows on the PIN pad, and the PIN isn't lost", async () => {
  const { user } = openPlay({
    [LIST]: [{ body: [AINA, DANISH] }, { body: [{ ...AINA, nickname: "Aina Sofia" }, DANISH] }],
  });
  await user.click(await nest("Aina"));
  await user.keyboard("12");
  lookAgain();
  expect(await screen.findByRole("heading", { name: "Hi Aina Sofia!" })).toBeInTheDocument();
  expect(eggs()).toBe("2 of 4");
});

test("doesn't ask anyone to tap a nest before there is one", async () => {
  const slow = later({ body: [AINA] });
  openPlay({ [LIST]: slow.answer });
  await waitFor(() => {
    expect(document.title).not.toBe("");
  });
  expect(await screen.findByText("Opening…")).toBeInTheDocument();
  expect(screen.queryByText("Tap your nest.")).not.toBeInTheDocument();
  slow.arrive();
  expect(await screen.findByText("Tap your nest.")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Who's playing?" })).toHaveFocus();
});

test("another player can take a turn", async () => {
  const { sent, user } = openPlay({
    "GET /api/me": [me("child"), me("device")],
    "DELETE /api/child-session": { status: 204 },
    ...HOME,
  });
  await user.click(await screen.findByRole("button", { name: "Change player" }));
  expect(await nest("Danish")).toBeInTheDocument();
  expect(sent.map(({ route }) => route)).toContain("DELETE /api/child-session");
});

const NOT_FROM_HERE = { status: 403, body: { detail: "You can't open this from here." } };

// The other one may have entered in another tab.
test("nothing of one child's page is left for the other", async () => {
  const at = (child: object) => ({ body: { role: "child", child } });
  let slow = false;
  openPlay({
    "GET /api/me": [at(AINA), at(DANISH)],
    "GET /api/child/home": () =>
      slow
        ? new Promise(() => undefined)
        : { body: { nickname: "Aina", avatar: "trike", games: [] } },
  });
  await screen.findByRole("heading", { name: "Hi Aina!" });
  slow = true;
  lookAgain();
  await waitFor(() => {
    expect(screen.queryByRole("heading", { name: "Hi Aina!" })).not.toBeInTheDocument();
  });
});

test("a page that can't be drawn says so, instead of staying empty", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  openPlay({
    "GET /api/me": me("child"),
    "GET /api/child/home": { body: { nickname: "Aina", avatar: "a new one", games: [] } },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Something went wrong on our side. Try again in a minute.",
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  expect(log).toHaveBeenCalled();
});

test("says so when changing players didn't work", async () => {
  const { user } = openPlay({
    "GET /api/me": me("child"),
    "DELETE /api/child-session": { status: 500, body: { detail: "Something went wrong." } },
    ...HOME,
  });
  await user.click(await screen.findByRole("button", { name: "Change player" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  expect(screen.getByRole("heading", { name: "Hi Aina!" })).toBeInTheDocument();
});

test("a visit that has ended goes back to who's playing, without a warning", async () => {
  const slow = later(me("device"));
  openPlay({
    "GET /api/me": [me("child"), slow.answer],
    "GET /api/child/home": NOT_FROM_HERE,
  });
  await waitFor(() => {
    expect(screen.getByText("Opening…")).toBeInTheDocument();
  });
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  slow.arrive();
  expect(await nest("Aina")).toBeInTheDocument();
});

test("a refusal that nothing explains is shown, with a way to try again", async () => {
  const { user } = openPlay({
    "GET /api/me": me("child"),
    "GET /api/child/home": [NOT_FROM_HERE, HOME["GET /api/child/home"]],
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("You can't open this from here.");
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Hi Aina!" })).toHaveFocus();
});

test("signing out in another tab takes the names away here too", async () => {
  openPlay({ "GET /api/me": [me("device"), me("guest")] });
  await nest("Aina");
  lookAgain();
  expect(await screen.findByText("Ask your parent to sign in")).toBeInTheDocument();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
});

test("offers to try again when the children can't be loaded", async () => {
  const { user } = openPlay({
    [LIST]: [{ status: 500, body: { detail: "Something went wrong." } }, { body: [AINA] }],
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await nest("Aina")).toBeInTheDocument();
});

test("a parent still signed in goes to their own area, not the children's", async () => {
  openPlay({ "GET /api/me": me("parent"), "GET /api/children": { body: [AINA] } });
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/parent");
});
