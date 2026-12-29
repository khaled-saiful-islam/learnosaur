import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { pass } from "../../test/clock";
import { AINA, DANISH } from "../../test/family";
import { beAway, lookAgain } from "../../test/lookAgain";
import { fakeServer, me, storedKey, type Sent } from "../../test/server";

const ENTER = "POST /api/child-session";
const WRONG = { status: 401, body: { detail: "Not quite. Try again." } };
/** The page's half of the key, and who's in, so nobody has to ask that */
const OPEN = { body: { key: "our-half", child: AINA, same_pin: [] } };
const SAME_PIN = { body: { key: null, child: null, same_pin: [AINA, DANISH] } };
const HOME = { "GET /api/child/home": { body: { nickname: "Aina", avatar: "trike", games: [] } } };

const pad = () => screen.findByRole("heading", { name: "Type your PIN" });
const eggs = () => screen.getByRole("status", { name: "PIN" }).textContent;

beforeEach(() => {
  document.cookie = "learnosaur_page=; Max-Age=0; Path=/";
  window.history.replaceState(null, "", "/play");
});

/** Open the children's area on a device that belongs to a family. */
function openPlay(routes: Parameters<typeof fakeServer>[0] = {}) {
  const sent = fakeServer({
    "GET /api/me": me("device"),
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

/** Tap the numbers of a PIN. */
async function tapPin(user: ReturnType<typeof userEvent.setup>, pin = "1234") {
  await pad();
  for (const digit of pin) await user.click(screen.getByRole("button", { name: digit }));
}

test("a device where no parent has signed in shows no names", async () => {
  const { sent } = openPlay({ "GET /api/me": me("guest") });
  expect(await screen.findByRole("heading", { name: "Ask your parent to sign in" })).toHaveFocus();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
  expect(sent.map(({ route }) => route)).toEqual(["GET /api/me"]);
  for (const name of ["Parents", "I'm the parent"])
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", "/sign-in");
});

test("a family's device opens on the PIN, and doesn't even ask for names", async () => {
  window.history.replaceState(null, "", "/");
  const { sent } = openPlay();
  expect(await pad()).toHaveFocus();
  expect(sent.map(({ route }) => route)).toEqual(["GET /api/me"]);
  expect(window.location.pathname).toBe("/play");
  expect(screen.getByRole("link", { name: "Children" })).toHaveAttribute("aria-current", "true");
  expect(screen.getByRole("link", { name: "Parents" })).toHaveAttribute("href", "/sign-in");
});

test("a family without children is told what to do", async () => {
  const { user } = openPlay({
    [ENTER]: { status: 404, body: { detail: "Ask your parent to add you first." } },
  });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("Ask your parent to add you first.");
});

test("two children with the same PIN say who they are", async () => {
  const { sent, user } = openPlay({
    "GET /api/me": [me("device"), me("child")],
    [ENTER]: [SAME_PIN, OPEN],
    ...HOME,
  });
  await tapPin(user);
  expect(await screen.findByRole("heading", { name: "Who are you?" })).toHaveFocus();
  const aina = screen.getByRole("button", { name: "Aina" });
  expect(within(aina).getByTestId("avatar")).toHaveAttribute("data-avatar", "trike");
  // A number typed now is no new PIN.
  await user.keyboard("5678");
  await user.click(aina);
  expect(await screen.findByRole("heading", { name: "Hi Aina!" })).toHaveFocus();
  expect(pinsSent(sent).map(({ body }) => body)).toEqual([
    { pin: "1234" },
    { pin: "1234", child_id: AINA.id },
  ]);
});

test("if that doesn't work, the names are gone and the PIN is asked again", async () => {
  const { user } = openPlay({ [ENTER]: [SAME_PIN, WRONG] });
  await tapPin(user);
  await user.click(await screen.findByRole("button", { name: "Danish" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Not quite. Try again.");
  expect(await pad()).toBeInTheDocument();
  expect(screen.queryByText("Danish")).not.toBeInTheDocument();
  expect(eggs()).toBe("0 of 4");
});

test("the right PIN opens that child's own dashboard", async () => {
  const { sent, user } = openPlay({
    "GET /api/me": [me("device"), me("child")],
    [ENTER]: OPEN,
    ...HOME,
  });
  await tapPin(user);
  expect(await screen.findByRole("heading", { name: "Hi Aina!" })).toHaveFocus();
  expect(sent).toContainEqual({ route: ENTER, body: { pin: "1234" } });
  expect(screen.getByText("No games yet. Your parent can make one for you.")).toBeInTheDocument();
});

test("the PIN can be typed on a keyboard, and corrected", async () => {
  const { sent, user } = openPlay({ [ENTER]: WRONG });
  await pad();
  expect(eggs()).toBe("0 of 4");
  await user.keyboard("12x");
  expect(eggs()).toBe("2 of 4");
  await user.keyboard("{Backspace}");
  expect(eggs()).toBe("1 of 4");
  await user.keyboard("567");
  await waitFor(() => {
    expect(sent).toContainEqual({ route: ENTER, body: { pin: "1567" } });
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
  const { sent } = openPlay({ [ENTER]: () => slow.then(() => WRONG) });
  await pad();
  for (const key of ["1", "2", "3", "4", "5", "6", "Backspace", "4"])
    fireEvent.keyDown(window, { key });
  answer();
  await screen.findByRole("alert");
  expect(sent.filter(({ route }) => route === ENTER)).toEqual([
    { route: ENTER, body: { pin: "1234" } },
  ]);
});

const PAUSED = { status: 429, body: { detail: "Too many tries. Wait 1 minute." } };
const FOR_A_MINUTE = { headers: { "Retry-After": "60" } };

test.each([
  ["the fifth wrong try", { ...WRONG, ...FOR_A_MINUTE }],
  ["a try during a pause", { ...PAUSED, ...FOR_A_MINUTE }],
])("after %s, the pad counts down and then works", async (_, paused) => {
  const { sent, user } = openPlay({ [ENTER]: paused });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /^Too many tries. Wait (60|59) seconds.$/,
  );
  await user.keyboard("1234");
  await user.click(screen.getByRole("button", { name: "1" }));
  expect(pinsSent(sent)).toHaveLength(1);
  expect(eggs()).toBe("0 of 4");
  await pass(30_000);
  expect(screen.getByRole("timer")).toHaveTextContent(/^(30|29) seconds$/);
  await pass(31_000);
  expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("You can try again now.");
  await user.keyboard("1234");
  expect(pinsSent(sent)).toHaveLength(2);
});

test("a countdown is read out once, not every second", async () => {
  const { user } = openPlay({ [ENTER]: { ...PAUSED, ...FOR_A_MINUTE } });
  await tapPin(user);
  const alert = await screen.findByRole("alert");
  const number = within(alert).getByRole("timer");
  expect(number).toHaveAttribute("aria-live", "off");
  expect(number).toHaveTextContent(/^\d+ seconds$/);
});

test("a countdown is right after the device has slept", async () => {
  const { user } = openPlay({ [ENTER]: { ...PAUSED, ...FOR_A_MINUTE } });
  await tapPin(user);
  await screen.findByRole("timer");
  // Timers stand still while a device sleeps. The clock doesn't.
  vi.setSystemTime(Date.now() + 40_000);
  await pass(1_000);
  expect(screen.getByRole("timer")).toHaveTextContent(/^(19|18) seconds$/);
  vi.setSystemTime(Date.now() + 40_000);
  await pass(1_000);
  expect(screen.queryByRole("timer")).not.toBeInTheDocument();
});

test("a countdown goes on when someone sets the device's clock back", async () => {
  const { user } = openPlay({ [ENTER]: { ...PAUSED, ...FOR_A_MINUTE } });
  await tapPin(user);
  await screen.findByRole("timer");
  vi.setSystemTime(Date.now() - 3_600_000);
  await pass(20_000);
  expect(screen.getByRole("timer")).toHaveTextContent(/^(40|39) seconds$/);
});

test("a countdown ends with 1 second, not 1 seconds", async () => {
  const { user } = openPlay({ [ENTER]: { ...PAUSED, headers: { "Retry-After": "1" } } });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent(/^Too many tries. Wait 1 second.$/);
});

test("a pause without a time still says what's wrong", async () => {
  const { user } = openPlay({ [ENTER]: PAUSED });
  await tapPin(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many tries. Wait 1 minute.");
});

test("a key held down counts once", async () => {
  const { sent } = openPlay();
  await pad();
  fireEvent.keyDown(window, { key: "1" });
  for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: "1", repeat: true });
  expect(eggs()).toBe("1 of 4");
  expect(pinsSent(sent)).toEqual([]);
});

test("Enter and Space press the key that has focus, once", async () => {
  const { sent, user } = openPlay({ [ENTER]: WRONG });
  await pad();
  screen.getByRole("button", { name: "7" }).focus();
  await user.keyboard("{Enter}");
  expect(eggs()).toBe("1 of 4");
  await user.keyboard(" ");
  expect(eggs()).toBe("2 of 4");
  await user.keyboard("12");
  await waitFor(() => {
    expect(pinsSent(sent)).toEqual([{ route: ENTER, body: { pin: "7712" } }]);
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

test("someone who goes to the other tab while the PIN is being checked stays there", async () => {
  const slow = later(OPEN);
  const { user } = openPlay({ [ENTER]: slow.answer });
  await tapPin(user);
  await user.click(screen.getByRole("link", { name: "Parents" }));
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  slow.arrive();
  await pass(50);
  expect(window.location.pathname).toBe("/sign-in");
  // Somebody else may be holding the device by now, so they type a PIN too (ACC-10)
  await user.click(screen.getByRole("link", { name: "Children" }));
  expect(await pad()).toBeInTheDocument();
  expect(screen.queryByText(/Aina/)).not.toBeInTheDocument();
  expect(storedKey()).toBeUndefined();
});

test("two names don't stay on the screen for whoever comes along later", async () => {
  const { user } = openPlay({ [ENTER]: SAME_PIN });
  await tapPin(user);
  await screen.findByRole("heading", { name: "Who are you?" });
  beAway(61_000);
  expect(await pad()).toBeInTheDocument();
  expect(screen.queryByText("Danish")).not.toBeInTheDocument();
  expect(eggs()).toBe("0 of 4");
});

test("while one PIN is being checked, a new one can't get stuck", async () => {
  const slow = later(WRONG);
  const { user } = openPlay({ [ENTER]: slow.answer });
  await tapPin(user);
  await user.click(screen.getByRole("link", { name: "Parents" }));
  await user.click(screen.getByRole("link", { name: "Children" }));
  await pad();
  for (const key of "5678") fireEvent.keyDown(window, { key });
  expect(eggs()).toBe("0 of 4");
  expect(await screen.findByText("Opening…")).toBeInTheDocument();
  slow.arrive();
  expect(await screen.findByText("Forgot it? Ask your parent.")).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "5" });
  await waitFor(() => {
    expect(eggs()).toBe("1 of 4");
  });
});

test("a slow reply says that it's on its way", async () => {
  const slow = later(OPEN);
  const { user } = openPlay({
    "GET /api/me": [me("device"), me("child")],
    [ENTER]: slow.answer,
    ...HOME,
  });
  await tapPin(user);
  expect(screen.getByText("Opening…")).toHaveRole("status");
  expect(screen.queryByText("Forgot it? Ask your parent.")).not.toBeInTheDocument();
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

test("a right PIN opens at once, without asking again who it is", async () => {
  const { sent, user } = openPlay({
    "GET /api/me": [me("device"), { status: 502 }],
    [ENTER]: OPEN,
    ...HOME,
  });
  await tapPin(user);
  expect(await screen.findByText(/No games yet/)).toBeInTheDocument();
  expect(storedKey()).toBe("our-half");
  expect(sent.filter(({ route }) => route === "GET /api/me")).toHaveLength(1);
});

test("another player can take a turn", async () => {
  const { sent, user } = openPlay({
    "GET /api/me": [me("child"), me("device")],
    "DELETE /api/child-session": { status: 204 },
    ...HOME,
  });
  const otherTab = new BroadcastChannel("learnosaur-changed-hands");
  const heardThere = new Promise((resolve) => {
    otherTab.onmessage = resolve;
  });
  await user.click(await screen.findByRole("button", { name: "Change player" }));
  expect(await pad()).toBeInTheDocument();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
  expect(sent.map(({ route }) => route)).toContain("DELETE /api/child-session");
  // Their games may be open in another tab too
  await heardThere;
  otherTab.close();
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

test("a visit that has ended goes back to the PIN, without a warning", async () => {
  const slow = later(me("device"));
  openPlay({
    "GET /api/me": [me("child"), slow.answer],
    "GET /api/child/home": NOT_FROM_HERE,
  });
  await waitFor(() => {
    expect(screen.getByText("Opening…")).toBeInTheDocument();
  });
  await pass(20);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  slow.arrive();
  expect(await pad()).toBeInTheDocument();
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

test("forgetting the device in another tab stops the PINs here too", async () => {
  openPlay({ "GET /api/me": [me("device"), me("guest")] });
  await pad();
  lookAgain();
  expect(await screen.findByText("Ask your parent to sign in")).toBeInTheDocument();
});

test("a parent still signed in goes to their own area, not the children's", async () => {
  openPlay({ "GET /api/me": me("parent"), "GET /api/children": { body: [AINA] } });
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/parent");
});
