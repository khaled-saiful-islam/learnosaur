import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { fakeServer, me } from "./test/server";

const open = (path: string) => {
  window.history.replaceState(null, "", path);
  render(<App />);
};

test("someone new starts by creating an account", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  open("/");
  expect(await screen.findByRole("button", { name: "Create account" })).toBeInTheDocument();
  expect(document.title).toBe("Create an account | Learnosaur");
});

test("a guest can go between creating an account and signing in", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  open("/");
  await userEvent.setup().click(await screen.findByRole("link", { name: "Sign in" }));
  expect(screen.getByRole("heading", { name: "Welcome back" })).toHaveFocus();
  await userEvent.setup().click(screen.getByRole("link", { name: "Create account" }));
  expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
});

test.each(["guest", "device", "child"] as const)(
  "the parent area asks a %s to sign in",
  async (role) => {
    fakeServer({ "GET /api/me": me(role) });
    open("/parent");
    expect(await screen.findByLabelText("Your password")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  },
);

test.each(["/", "/sign-in", "/sign-up"])(
  "a parent who is signed in goes from %s to the parent area",
  async (path) => {
    fakeServer({ "GET /api/me": me("parent"), "GET /api/children": { body: [] } });
    open(path);
    expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/parent");
  },
);

test("signing out leads to the children's nests, not to a form", async () => {
  const sent = fakeServer({
    "GET /api/me": [me("parent"), me("device")],
    "GET /api/children": { body: [] },
    "POST /api/auth/sign-out": { status: 204 },
    "GET /api/device/children": { body: [{ id: "a1", nickname: "Aina", avatar: "trike" }] },
  });
  open("/parent");
  await userEvent.setup().click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("button", { name: "Aina" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/sign-in");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(sent.map(({ route }) => route)).toContain("POST /api/auth/sign-out");
});

test("a forgotten device goes back to signing in", async () => {
  const sent = fakeServer({
    "GET /api/me": [me("parent"), me("guest")],
    "GET /api/children": { body: [] },
    "DELETE /api/device": { status: 204 },
  });
  open("/parent");
  await userEvent.setup().click(await screen.findByRole("button", { name: "Forget this device" }));
  expect(await screen.findByLabelText("Your password")).toBeInTheDocument();
  expect(sent.map(({ route }) => route)).toContain("DELETE /api/device");
});

test("says so when signing out didn't work", async () => {
  fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [] },
    "POST /api/auth/sign-out": { status: 500, body: { detail: "Something went wrong." } },
  });
  open("/parent");
  await userEvent.setup().click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
});

test("an address that doesn't exist leads somewhere useful", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  open("/no-such-page");
  expect(await screen.findByRole("button", { name: "Create account" })).toBeInTheDocument();
});

test("offers to try again when the server can't be reached", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  open("/");
  expect(await screen.findByRole("alert")).toHaveTextContent("We can't reach Learnosaur");
  let answer = () => {};
  const slow = new Promise<void>((resolve) => {
    answer = resolve;
  });
  fakeServer({ "GET /api/me": () => slow.then(() => me("guest")) });
  await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
  expect(screen.getByRole("status")).toHaveTextContent("Opening…");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  answer();
  expect(await screen.findByRole("button", { name: "Create account" })).toBeInTheDocument();
});
