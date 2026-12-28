import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { App } from "../../App";
import { fakeServer, LET_IN, me } from "../../test/server";

const LIST = "GET /api/device/children";
const SIGN_IN = "POST /api/auth/sign-in";
const AINA = { id: "a1", nickname: "Aina", avatar: "trike" };
const DANISH = { id: "d1", nickname: "Danish", avatar: "rex" };

beforeEach(() => {
  window.history.replaceState(null, "", "/sign-in");
});

function openSignIn(routes: Parameters<typeof fakeServer>[0] = {}) {
  const sent = fakeServer({
    "GET /api/me": me("device"),
    [LIST]: { body: [AINA, DANISH] },
    ...routes,
  });
  render(<App />);
  return { sent, user: userEvent.setup() };
}

const section = () => screen.findByRole("region", { name: "Children" });
const nest = async (name: string) => within(await section()).findByRole("button", { name });

const forParents = () => screen.findByRole("link", { name: "For parents" });

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await forParents());
  await user.type(await screen.findByLabelText("Your email"), "mum@mail.com");
  await user.type(screen.getByLabelText("Your password"), "dino-eggs-42");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

test("a child taps their nest and types their PIN", async () => {
  const { user, sent } = openSignIn({
    "GET /api/me": [me("device"), { body: { role: "child", child: AINA } }],
    "POST /api/child-session": { status: 204 },
    "GET /api/child/home": { body: { nickname: "Aina", avatar: "trike", games: [] } },
  });
  expect(await nest("Danish")).toBeInTheDocument();
  await user.click(await nest("Aina"));
  for (const digit of "1234") await user.click(await screen.findByRole("button", { name: digit }));
  expect(await screen.findByText(/No games yet/)).toBeInTheDocument();
  expect(sent.find(({ route }) => route === "POST /api/child-session")?.body).toEqual({
    child_id: "a1",
    pin: "1234",
  });
});

test("Back from the PIN leads to who's playing, and then to the sign-in page", async () => {
  const { user } = openSignIn();
  await user.click(await nest("Aina"));
  await user.click(await screen.findByRole("button", { name: "Back" }));
  expect(await screen.findByRole("heading", { name: "Who's playing?" })).toBeInTheDocument();
  act(() => {
    window.history.back();
  });
  expect(await nest("Aina")).toBeInTheDocument();
});

test("a child sees no box for an email, until a parent asks for it", async () => {
  const { user } = openSignIn();
  await nest("Aina");
  expect(screen.queryByLabelText("Your email")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Your password")).not.toBeInTheDocument();
  await user.click(await forParents());
  expect(await screen.findByRole("heading", { name: "Parents" })).toHaveFocus();
  expect(await nest("Aina")).toBeInTheDocument();
  act(() => {
    window.history.back();
  });
  expect(await forParents()).toBeInTheDocument();
  expect(screen.queryByLabelText("Your email")).not.toBeInTheDocument();
});

test("a device where no parent has signed in shows no names, and says what to do", async () => {
  const { sent } = openSignIn({ "GET /api/me": me("guest") });
  expect(
    within(await section()).getByText(/^First, your parent signs in below/),
  ).toBeInTheDocument();
  expect(within(await section()).queryByRole("button")).not.toBeInTheDocument();
  // Nothing else can be done here yet, so the form is open.
  expect(screen.getByLabelText("Your email")).toBeInTheDocument();
  expect(sent.map(({ route }) => route)).toEqual(["GET /api/me"]);
});

test("a child isn't told to tap a nest before there is one", async () => {
  openSignIn({ [LIST]: () => new Promise(() => {}) });
  expect(await within(await section()).findByText("Looking for your nest…")).toBeInTheDocument();
  expect(within(await section()).queryByText(/Tap your nest/)).not.toBeInTheDocument();
});

test("a family without children is told what to do", async () => {
  openSignIn({ [LIST]: { body: [] } });
  expect(
    await within(await section()).findByText("Ask your parent to add you."),
  ).toBeInTheDocument();
});

test("a child who is already inside sees only their own nest, and goes back in", async () => {
  const { user } = openSignIn({
    "GET /api/me": { body: { role: "child", child: AINA } },
    "GET /api/child/home": { body: { nickname: "Aina", avatar: "trike", games: [] } },
  });
  expect(within(await section()).getAllByRole("button")).toHaveLength(1);
  await user.click(await nest("Aina"));
  expect(await screen.findByText(/No games yet/)).toBeInTheDocument();
});

test("a parent can sign in before the nests arrive", async () => {
  const { user } = openSignIn({
    "GET /api/me": [me("device"), me("parent")],
    [LIST]: () => new Promise(() => {}),
    [SIGN_IN]: LET_IN,
    "GET /api/children": { body: [] },
  });
  await signIn(user);
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
});

test("when the nests can't be reached, a child can try again and a parent keeps typing", async () => {
  const { user } = openSignIn({ [LIST]: [{ status: 502 }, { body: [AINA] }] });
  await user.click(await forParents());
  await user.type(await screen.findByLabelText("Your email"), "mum@mail.com");
  await user.click(await within(await section()).findByRole("button", { name: "Try again" }));
  expect(await nest("Aina")).toBeInTheDocument();
  expect(screen.getByLabelText("Your email")).toHaveValue("mum@mail.com");
});

test("the names go when the parent forgets this device in another tab", async () => {
  const { user } = openSignIn({
    "GET /api/me": [me("device"), me("guest")],
    [LIST]: [{ body: [AINA] }, { status: 401, body: { detail: "Sign in first." } }],
  });
  await nest("Aina");
  await user.click(await forParents());
  await user.type(await screen.findByLabelText("Your email"), "mum@mail.com");
  act(() => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(await screen.findByText(/^First, your parent signs in below/)).toBeInTheDocument();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Your email")).toHaveValue("mum@mail.com");
});
