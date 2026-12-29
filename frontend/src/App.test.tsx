import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { AINA } from "./test/family";
import { fakeServer, me } from "./test/server";

const open = (path: string) => {
  window.history.replaceState(null, "", path);
  render(<App />);
};

const front = () => screen.findByRole("heading", { name: "Sign in" });

test("a new device opens on one page, with every way in", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  open("/");
  expect(await front()).toHaveFocus();
  expect(document.title).toBe("Sign in | Learnosaur");
  const ways = screen.getAllByRole("link").map((it) => [it.textContent, it.getAttribute("href")]);
  expect(ways).toEqual([
    ["Parents", "/sign-in"],
    ["Children", "/play"],
    ["Create an account", "/sign-up"],
  ]);
});

test("a guest can go between signing in and creating an account", async () => {
  fakeServer({ "GET /api/me": me("guest") });
  open("/");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("link", { name: "Create an account" }));
  expect(screen.getByRole("heading", { name: "Create your account" })).toHaveFocus();
  expect(screen.getByRole("link", { name: "Parents" })).toHaveAttribute("aria-current", "true");
  await user.click(screen.getByRole("link", { name: "Sign in" }));
  expect(await front()).toHaveFocus();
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

// The owner signed out and still saw the children's names (D-31).
test("after signing out nobody sees a child's name, and nothing asks for one", async () => {
  const sent = fakeServer({
    "GET /api/me": [me("parent"), me("device")],
    "GET /api/children": { body: [AINA] },
    "POST /api/auth/sign-out": { status: 204 },
  });
  open("/parent");
  const user = userEvent.setup();
  expect((await screen.findAllByText("Aina")).length).toBeGreaterThan(0);
  await user.click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await front()).toBeInTheDocument();
  expect(window.location.pathname).toBe("/sign-in");
  const before = sent.length;
  for (const name of ["Children", "Parents"]) {
    expect(document.body).not.toHaveTextContent("Aina");
    await user.click(screen.getByRole("link", { name }));
  }
  expect(sent).toHaveLength(before);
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
  expect(await front()).toBeInTheDocument();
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
  expect(await front()).toBeInTheDocument();
});
