import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { lookAgain } from "../../test/lookAgain";
import { browserFillsIn } from "../../test/savedPassword";
import { fakeServer, LET_IN, me } from "../../test/server";

const SIGN_UP = "POST /api/auth/sign-up";
/** The hatching takes more than a second. */
const SLOW = { timeout: 3000 };
const consentBox = () => screen.getByRole("checkbox", { name: /I'm their parent or guardian/ });
const createButton = () => screen.getByRole("button", { name: "Create account" });

beforeEach(() => {
  window.history.replaceState(null, "", "/sign-up");
});

async function fillIn({ email = "mum@mail.com", password = "dino-eggs-42", consent = true } = {}) {
  const user = userEvent.setup();
  if (email) await user.type(await screen.findByLabelText("Your email"), email);
  if (password) await user.type(await screen.findByLabelText("Choose a password"), password);
  if (consent) await user.click(consentBox());
  return user;
}

test("creates the account and opens the parent area", async () => {
  const sent = fakeServer({
    "GET /api/me": [me("guest"), me("parent")],
    "GET /api/children": { body: [] },
    [SIGN_UP]: LET_IN,
  });
  render(<App />);
  const user = await fillIn();
  await user.click(createButton());
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
  expect(sent.find(({ route }) => route === SIGN_UP)?.body).toEqual({
    email: "mum@mail.com",
    password: "dino-eggs-42",
    consent: true,
  });
});

test.each([
  ["consent", { consent: false }, /Tick this/, consentBox],
  ["an email", { email: "" }, /Type your email/, () => screen.getByLabelText("Your email")],
  [
    "a whole email",
    { email: "mum@mail" },
    /Type your email/,
    () => screen.getByLabelText("Your email"),
  ],
  [
    "a shorter password",
    { password: "x".repeat(129) },
    /128 characters or fewer/,
    () => screen.getByLabelText("Choose a password"),
  ],
  [
    "a password",
    { password: "seven77" },
    /at least 8/,
    () => screen.getByLabelText("Choose a password"),
  ],
])("asks for %s before sending anything", async (_, answers, message, field) => {
  const sent = fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  const user = await fillIn(answers);
  await user.click(createButton());
  expect(field()).toBeInvalid();
  expect(field()).toHaveAccessibleDescription(message);
  expect(field()).toHaveFocus();
  expect(sent.map(({ route }) => route)).toEqual(["GET /api/me"]);
});

test.each([8, 128])("accepts a password of exactly %i characters", async (length) => {
  const sent = fakeServer({
    "GET /api/me": [me("guest"), me("parent")],
    "GET /api/children": { body: [] },
    [SIGN_UP]: LET_IN,
  });
  render(<App />);
  const user = await fillIn({ password: "" });
  await user.click(screen.getByLabelText("Choose a password"));
  await user.paste("x".repeat(length));
  await user.click(createButton());
  await screen.findByRole("button", { name: "Sign out" });
  expect(sent.map(({ route }) => route)).toContain(SIGN_UP);
});

test("a message goes away when its field is put right", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  const user = await fillIn({ consent: false });
  await user.click(createButton());
  expect(consentBox()).toBeInvalid();
  await user.click(consentBox());
  expect(consentBox()).toBeValid();
});

test("says what went wrong and keeps what was typed", async () => {
  fakeServer({
    "GET /api/me": me("guest"),
    [SIGN_UP]: {
      status: 409,
      body: { detail: "This email already has an account. Sign in instead." },
    },
  });
  render(<App />);
  const user = await fillIn();
  await user.click(createButton());
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This email already has an account. Sign in instead.",
  );
  expect(screen.getByLabelText("Your email")).toHaveValue("mum@mail.com");
  expect(screen.getByLabelText("Choose a password")).toHaveValue("dino-eggs-42");
  expect(consentBox()).toBeChecked();
  expect(createButton()).toBeEnabled();
});

test.each([
  ["email", "Your email"],
  ["password", "Choose a password"],
])("marks the %s the server refused, until it's changed", async (field, label) => {
  fakeServer({
    "GET /api/me": me("guest"),
    [SIGN_UP]: { status: 422, body: { detail: "Check it.", fields: [field] } },
  });
  render(<App />);
  const user = await fillIn();
  await user.click(createButton());
  await expect.poll(() => screen.getByLabelText(label)).toBeInvalid();
  expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/can't use this one/);
  await user.type(screen.getByLabelText(label), "m");
  expect(screen.getByLabelText(label)).toBeValid();
});

/** Without this, tests ask for less movement, so the hatching takes no time. */
const withMovement = () => vi.stubGlobal("matchMedia", () => ({ matches: false }));

test("the egg hatches once the account is made", async () => {
  withMovement();
  fakeServer({
    "GET /api/me": me("guest"),
    "GET /api/children": { body: [] },
    [SIGN_UP]: LET_IN,
  });
  render(<App />);
  const user = await fillIn();
  expect(screen.getByTestId("egg")).toHaveAttribute("data-hatched", "false");
  await user.click(createButton());
  await expect.poll(() => screen.getByTestId("egg")).toHaveAttribute("data-hatched", "true");
  expect(await screen.findByRole("button", { name: "Sign out" }, SLOW)).toBeInTheDocument();
});

test("coming back to the tab while the egg hatches doesn't stop it", async () => {
  withMovement();
  const sent = fakeServer({
    "GET /api/me": [me("guest"), me("device")],
    "GET /api/children": { body: [] },
    [SIGN_UP]: LET_IN,
  });
  render(<App />);
  const user = await fillIn();
  await user.click(createButton());
  await expect.poll(() => screen.getByTestId("egg")).toHaveAttribute("data-hatched", "true");
  lookAgain();
  await waitFor(() => {
    expect(sent.filter(({ route }) => route === "GET /api/me")).toHaveLength(2);
  });
  expect(screen.getByTestId("egg")).toHaveAttribute("data-hatched", "true");
  expect(await screen.findByRole("button", { name: "Sign out" }, SLOW)).toBeInTheDocument();
});

test("can't be sent twice while it's saving", async () => {
  let finish = () => {};
  const saving = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const sent = fakeServer({
    "GET /api/me": [me("guest"), me("parent")],
    "GET /api/children": { body: [] },
    [SIGN_UP]: async () => {
      await saving;
      return LET_IN;
    },
  });
  render(<App />);
  const user = await fillIn();
  await user.dblClick(createButton());
  await user.click(await screen.findByRole("button", { name: "Creating your account…" }));
  await user.type(screen.getByLabelText("Your email"), "{Enter}");
  expect(screen.getByTestId("egg")).toHaveAttribute("data-hatched", "false");
  finish();
  await screen.findByRole("button", { name: "Sign out" });
  expect(sent.filter(({ route }) => route === SIGN_UP)).toHaveLength(1);
});

test("each answer paints more of the egg", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  const egg = await screen.findByTestId("egg");
  expect(egg).toHaveAttribute("data-painted", "0");
  await fillIn({ password: "", consent: false });
  expect(egg).toHaveAttribute("data-painted", "1");
  await fillIn({ email: "" });
  expect(egg).toHaveAttribute("data-painted", "3");
});

test("the password can be shown and hidden without sending the form", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  const password = await screen.findByLabelText("Choose a password");
  expect(password).toHaveAttribute("type", "password");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Show password" }));
  expect(password).toHaveAttribute("type", "text");
  await user.click(screen.getByRole("button", { name: "Hide password" }));
  expect(password).toHaveAttribute("type", "password");
  expect(password).toBeValid();
});

// A password that only the browser knows would lock its own parent out: later it has to be typed.
test("a password the browser suggests isn't taken", async () => {
  const sent = fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  const user = await fillIn({ password: "" });
  browserFillsIn(screen.getByLabelText("Choose a password"), "Xk4-suggested-9Qz");
  expect(screen.getByLabelText("Choose a password")).toHaveValue("");
  expect(screen.getByText(/^Type a password of your own\./)).toBeInTheDocument();
  await user.click(createButton());
  expect(sent.map(({ route }) => route)).toEqual(["GET /api/me"]);
  // So a parent who already has an account doesn't find their old password here.
  expect(screen.getByLabelText("Choose a password")).toHaveAttribute(
    "autocomplete",
    "new-password",
  );
});
