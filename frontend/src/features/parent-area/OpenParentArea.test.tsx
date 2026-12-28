import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { App } from "../../App";
import { AINA } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { browserFillsIn, WAYS_TO_FILL_IN } from "../../test/savedPassword";
import { fakeServer, LET_IN, me, storedKey } from "../../test/server";

const UNLOCK = "POST /api/parent-session";
const SIGN_IN = "POST /api/auth/sign-in";
const SIGN_UP = "POST /api/auth/sign-up";
const HOME = { "GET /api/child/home": { body: { nickname: "Aina", avatar: "trike", games: [] } } };
const CHILDREN = { "GET /api/children": { body: [AINA] } };
const password = () => screen.findByLabelText("Your password");

function open(path: string, routes: Parameters<typeof fakeServer>[0]) {
  window.history.replaceState(null, "", path);
  // The sign-in page shows the family's nests too.
  const sent = fakeServer({ "GET /api/device/children": { body: [] }, ...routes });
  render(<App />);
  return { sent, user: userEvent.setup() };
}

test.each(["device", "child"] as const)(
  "the parent area asks a %s for the password",
  async (who) => {
    const { sent } = open("/parent", { "GET /api/me": me(who) });
    expect(await password()).toBeInTheDocument();
    expect(screen.queryByText("Aina")).not.toBeInTheDocument();
    expect(sent.map(({ route }) => route)).toEqual(["GET /api/me"]);
  },
);

test("a child's button to the parent area asks for the password, and Back returns", async () => {
  const { user } = open("/play", { "GET /api/me": me("child"), ...HOME });
  await user.click(await screen.findByRole("link", { name: "For parents" }));
  expect(await password()).toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "Children's area" }));
  expect(await screen.findByRole("heading", { name: "Hi Aina!" })).toBeInTheDocument();
});

test("the Back button after handing over asks for the password", async () => {
  const { user } = open("/parent", {
    "GET /api/me": [me("parent"), me("device")],
    ...CHILDREN,
    "POST /api/auth/sign-out": { status: 204 },
    "GET /api/device/children": { body: [AINA] },
  });
  await user.click(await screen.findByRole("button", { name: "Children's area" }));
  expect(await screen.findByRole("heading", { name: "Who's playing?" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/play");
  window.history.back();
  expect(await password()).toBeInTheDocument();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
});

/** A reply that comes when the test says so. */
function late() {
  let arrive = () => {};
  const reply = new Promise<typeof LET_IN>((resolve) => {
    arrive = () => {
      resolve(LET_IN);
    };
  });
  return { reply: () => reply, arrive };
}
const aMoment = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

/** Someone types the password at /parent, and the reply takes its time. */
async function openSlowly() {
  const { reply, arrive } = late();
  const { user } = open("/parent", {
    "GET /api/me": me("device"),
    "GET /api/device/children": { body: [AINA] },
    ...CHILDREN,
    [UNLOCK]: reply,
  });
  await user.type(await password(), "dino-eggs-42");
  await user.click(screen.getByRole("button", { name: "Open" }));
  return { user, arrive };
}
const parentArea = () => screen.queryByRole("button", { name: "Sign out" });

// By the time the reply comes, a child may be holding the device.
test("a late reply opens nothing for someone who left, even if they came back", async () => {
  const { user, arrive } = await openSlowly();
  await user.click(screen.getByRole("link", { name: "Children's area" }));
  await screen.findByRole("heading", { name: "Who's playing?" });
  await user.click(screen.getByRole("link", { name: "For parents" }));
  await password();
  arrive();
  await aMoment();
  expect(parentArea()).not.toBeInTheDocument();
  expect(storedKey()).toBeUndefined();
});

test("a late reply to signing in opens nothing after going back to the nests", async () => {
  const { reply, arrive } = late();
  const { user } = open("/sign-in", { "GET /api/me": me("device"), [SIGN_IN]: reply });
  await user.click(await screen.findByRole("link", { name: "For parents" }));
  await user.type(await screen.findByLabelText("Your email"), "mum@mail.com");
  await user.type(await password(), "dino-eggs-42");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  window.history.back();
  await screen.findByRole("link", { name: "For parents" });
  arrive();
  await aMoment();
  expect(parentArea()).not.toBeInTheDocument();
  expect(storedKey()).toBeUndefined();
});

test("a page the browser kept alive after they left opens nothing", async () => {
  const { arrive } = await openSlowly();
  window.dispatchEvent(new Event("pagehide"));
  arrive();
  await aMoment();
  expect(parentArea()).not.toBeInTheDocument();
  expect(storedKey()).toBeUndefined();
});

test("nothing opens behind another tab, until they come back to this one", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  const { arrive } = await openSlowly();
  document.dispatchEvent(new Event("visibilitychange"));
  arrive();
  await aMoment();
  expect(storedKey()).toBeUndefined();
  hidden.mockRestore();
  document.dispatchEvent(new Event("visibilitychange"));
  await waitFor(() => {
    expect(parentArea()).toBeInTheDocument();
  });
  expect(storedKey()).toBe("our-half");
});

test("nothing opens if they were away for more than a minute, and the password is gone", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  const { arrive } = await openSlowly();
  document.dispatchEvent(new Event("visibilitychange"));
  arrive();
  await aMoment();
  hidden.mockRestore();
  const now = Date.now();
  vi.spyOn(Date, "now").mockReturnValue(now + 61_000);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You were away, so type your password again.",
  );
  expect(await password()).toHaveValue("");
  expect(parentArea()).not.toBeInTheDocument();
  expect(storedKey()).toBeUndefined();
});

test.each(["/parent", "/sign-in#parents", "/sign-up"])(
  "a typed password doesn't stay at %s when they're away for more than a minute",
  async (path) => {
    const { user } = open(path, { "GET /api/me": me("device") });
    const box = await screen.findByLabelText(/^(Your|Choose a) password$/);
    await user.type(box, "dino-eggs-42");
    const hidden = vi.spyOn(document, "hidden", "get");
    const comeBackAfter = (ms: number) => {
      const now = Date.now();
      hidden.mockReturnValue(true);
      document.dispatchEvent(new Event("visibilitychange"));
      const clock = vi.spyOn(Date, "now").mockReturnValue(now + ms);
      hidden.mockReturnValue(false);
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      clock.mockRestore();
    };
    comeBackAfter(50_000);
    expect(box).toHaveValue("dino-eggs-42");
    comeBackAfter(61_000);
    expect(box).toHaveValue("");
  },
);

test("leaving while the egg hatches opens nothing", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const { sent, user } = open("/sign-up", { "GET /api/me": me("device"), [SIGN_UP]: LET_IN });
  await user.type(await screen.findByLabelText("Your email"), "mum@mail.com");
  await user.type(screen.getByLabelText("Choose a password"), "dino-eggs-42");
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await waitFor(() => {
    expect(sent.map(({ route }) => route)).toContain(SIGN_UP);
  });
  await user.click(screen.getByRole("link", { name: "Sign in" }));
  await aMoment(1500);
  expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  expect(storedKey()).toBeUndefined();
});

test("nothing is asked again between the right password and the parent area", async () => {
  const { sent, user } = open("/parent", {
    "GET /api/me": me("device"),
    ...CHILDREN,
    [UNLOCK]: LET_IN,
  });
  await user.type(await password(), "dino-eggs-42");
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
  expect(sent.map(({ route }) => route)).toEqual([
    "GET /api/me",
    UNLOCK,
    "GET /api/children",
    "GET /api/games",
  ]);
});

test("one message at a time", async () => {
  const { user } = open("/parent", {
    "GET /api/me": me("device"),
    [UNLOCK]: { status: 401, body: { detail: "That password isn't right." } },
  });
  await user.type(await password(), "wrong-one!");
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("That password isn't right.");
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByText("Type your password.")).toBeInTheDocument();
  expect(screen.queryByText("That password isn't right.")).not.toBeInTheDocument();
});

test("only the right password opens it", async () => {
  const { sent, user } = open("/parent", {
    "GET /api/me": [me("child"), me("child"), me("parent")],
    ...CHILDREN,
    [UNLOCK]: [{ status: 401, body: { detail: "That password isn't right." } }, LET_IN],
  });
  await password();
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(await password()).toBeInvalid();
  await user.type(await password(), "wrong-one!");
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("That password isn't right.");
  expect(await password()).toHaveValue("");
  await user.type(await password(), "dino-eggs-42");
  await user.click(screen.getByRole("button", { name: "Open" }));
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
  expect(sent.filter(({ route }) => route === UNLOCK).at(-1)?.body).toEqual({
    password: "dino-eggs-42",
  });
});

test("another parent can sign in to their own account", async () => {
  const { user } = open("/parent", { "GET /api/me": me("device") });
  await user.click(await screen.findByRole("link", { name: "Use another account" }));
  expect(await screen.findByLabelText("Your email")).toBeInTheDocument();
});

const YOURSELF = /^Type your password yourself\./;

// A browser that saved the parent's password would otherwise open the parent area for a child.
describe.each(WAYS_TO_FILL_IN)("a password that %s filled in", (_, happened) => {
  test.each([
    ["child", "/parent", "Open", UNLOCK],
    ["child", "/sign-in#parents", "Sign in", SIGN_IN],
    // A child can get here too, for example by creating an account and signing out.
    ["guest", "/sign-in#parents", "Sign in", SIGN_IN],
  ] as const)("doesn't count for a %s at %s", async (who, path, button, send) => {
    const { sent, user } = open(path, { "GET /api/me": me(who), [send]: { status: 204 } });
    browserFillsIn(await password(), "dino-eggs-42", happened);
    expect(await password()).toHaveValue("");
    expect(screen.getByText(YOURSELF)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: button }));
    expect(sent.map(({ route }) => route)).toEqual(["GET /api/me"]);
    await user.type(await password(), "d");
    expect(await password()).toHaveValue("d");
    expect(screen.queryByText(YOURSELF)).not.toBeInTheDocument();
  });
});

test("a password may be pasted, and put right", async () => {
  const { sent, user } = open("/parent", {
    "GET /api/me": [me("device"), me("parent")],
    ...CHILDREN,
    [UNLOCK]: LET_IN,
  });
  await user.click(await password());
  await user.paste("dino-eggs-422");
  await user.keyboard("{Backspace}{Enter}");
  expect(await screen.findByText("Year 3")).toBeInTheDocument();
  expect(sent.find(({ route }) => route === UNLOCK)?.body).toEqual({ password: "dino-eggs-42" });
});

test("what one person typed isn't left for the next", async () => {
  const { user } = open("/sign-in#parents", { "GET /api/me": [me("guest"), me("child")] });
  await user.type(await screen.findByLabelText("Your email"), "mum@mail.com");
  await user.type(await password(), "dino-eggs-42");
  lookAgain();
  await waitFor(() => {
    expect(screen.getByLabelText("Your password")).toHaveValue("");
  });
  expect(screen.getByLabelText("Your email")).toHaveValue("");
});
