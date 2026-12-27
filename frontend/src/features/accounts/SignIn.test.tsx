import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { App } from "../../App";
import { fakeServer, me } from "../../test/server";

const SIGN_IN = "POST /api/auth/sign-in";

beforeEach(() => {
  window.history.replaceState(null, "", "/sign-in");
});

async function signIn(email: string, password: string) {
  const user = userEvent.setup();
  if (email) await user.type(await screen.findByLabelText("Your email"), email);
  if (password) await user.type(await screen.findByLabelText("Your password"), password);
  await user.click(await screen.findByRole("button", { name: "Sign in" }));
}

test("opens the parent area", async () => {
  const sent = fakeServer({
    "GET /api/me": [me("guest"), me("parent")],
    "GET /api/children": { body: [] },
    [SIGN_IN]: { status: 204 },
  });
  render(<App />);
  await signIn("mum@mail.com", "dino-eggs-42");
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
  expect(sent.find(({ route }) => route === SIGN_IN)?.body).toEqual({
    email: "mum@mail.com",
    password: "dino-eggs-42",
  });
});

test.each([
  [401, "That email and password don't match."],
  [429, "Too many wrong tries. Wait 15 minutes."],
])("shows the server's message for %i and keeps the email", async (status, detail) => {
  fakeServer({ "GET /api/me": me("guest"), [SIGN_IN]: { status, body: { detail } } });
  render(<App />);
  await signIn("mum@mail.com", "wrong-one!");
  expect(await screen.findByRole("alert")).toHaveTextContent(detail);
  expect(screen.getByLabelText("Your email")).toHaveValue("mum@mail.com");
});

test("asks for both answers before sending anything", async () => {
  const sent = fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  await signIn("", "");
  expect(screen.getByLabelText("Your email")).toBeInvalid();
  expect(screen.getByLabelText("Your password")).toBeInvalid();
  expect(screen.getByLabelText("Your email")).toHaveFocus();
  expect(sent).toHaveLength(1);
});

test("a password manager can fill it in", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  expect(await screen.findByLabelText("Your email")).toHaveAttribute("autocomplete", "username");
  expect(screen.getByLabelText("Your password")).toHaveAttribute(
    "autocomplete",
    "current-password",
  );
});
