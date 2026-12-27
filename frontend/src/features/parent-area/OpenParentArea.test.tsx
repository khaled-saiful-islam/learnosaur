import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../../App";
import { AINA } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { browserFillsIn, WAYS_TO_FILL_IN } from "../../test/savedPassword";
import { fakeServer, me } from "../../test/server";

const UNLOCK = "POST /api/parent-session";
const SIGN_IN = "POST /api/auth/sign-in";
const HOME = { "GET /api/child/home": { body: { nickname: "Aina", avatar: "trike", games: [] } } };
const CHILDREN = { "GET /api/children": { body: [AINA] } };
const password = () => screen.findByLabelText("Your password");

function open(path: string, routes: Parameters<typeof fakeServer>[0]) {
  window.history.replaceState(null, "", path);
  const sent = fakeServer(routes);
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
    "POST /api/handover": { status: 204 },
    "GET /api/device/children": { body: [AINA] },
  });
  await user.click(await screen.findByRole("button", { name: "Children's area" }));
  expect(await screen.findByRole("heading", { name: "Who's playing?" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/play");
  window.history.back();
  expect(await password()).toBeInTheDocument();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
});

test("only the right password opens it", async () => {
  const { sent, user } = open("/parent", {
    "GET /api/me": [me("child"), me("child"), me("parent")],
    ...CHILDREN,
    [UNLOCK]: [{ status: 401, body: { detail: "That password isn't right." } }, { status: 204 }],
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
    ["child", "/sign-in", "Sign in", SIGN_IN],
    // A child can get here too, for example by creating an account and signing out.
    ["guest", "/sign-in", "Sign in", SIGN_IN],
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
    [UNLOCK]: { status: 204 },
  });
  await user.click(await password());
  await user.paste("dino-eggs-422");
  await user.keyboard("{Backspace}{Enter}");
  expect(await screen.findByText("Year 3")).toBeInTheDocument();
  expect(sent.find(({ route }) => route === UNLOCK)?.body).toEqual({ password: "dino-eggs-42" });
});

test("what one person typed isn't left for the next", async () => {
  const { user } = open("/sign-in", { "GET /api/me": [me("guest"), me("child")] });
  await user.type(await screen.findByLabelText("Your email"), "mum@mail.com");
  await user.type(await password(), "dino-eggs-42");
  lookAgain();
  await waitFor(() => {
    expect(screen.getByLabelText("Your password")).toHaveValue("");
  });
  expect(screen.getByLabelText("Your email")).toHaveValue("");
});
