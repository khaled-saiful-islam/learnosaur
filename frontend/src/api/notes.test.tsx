import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { App } from "../App";
import { gameOf, openGame, waiting } from "../test/changing";
import { AINA } from "../test/family";
import { fakeServer, LET_IN, me, storedKey } from "../test/server";
import { madeUp } from "../test/syllabus";
import { dropOldNotes, forgetNotes, onNotesForgotten } from "./notes";

const ABOUT_AINA = "Aina mixes up her 7 times table";
/** Everything this tab and this browser keep, except the mark of the last sign-out */
const kept = () =>
  JSON.stringify(
    [localStorage, sessionStorage].map((it) =>
      // Its value is random, so it can have any two letters in it.
      Object.entries(it).filter(([key]) => key !== "learnosaur-signed-out"),
    ),
  );

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/parent");
});

const write = () => {
  sessionStorage.setItem("learnosaur-making-4", JSON.stringify([{ work: ABOUT_AINA }]));
};

/** An ID that no random one can have in it by chance */
const CHILD = { ...AINA, id: "the-id-of-this-child" };
test.each([
  ["Sign out", { "POST /api/auth/sign-out": { status: 204 } }, "device"],
  ["Forget this device", { "DELETE /api/device": { status: 204 } }, "guest"],
] as const)("after %s, nothing a parent wrote stays in the browser", async (name, route, next) => {
  write();
  fakeServer({
    "GET /api/me": [me("parent"), me(next)],
    "GET /api/children": { body: [CHILD] },
    ...route,
  });
  render(<App />);
  const user = userEvent.setup();
  const button = await screen.findByRole("button", { name });
  expect(kept()).toContain("Aina");
  await user.click(button);
  await waitFor(() => {
    expect(button).not.toBeInTheDocument();
  });
  expect(kept()).not.toContain("Aina");
  expect(kept()).not.toContain(CHILD.id);
});

test("a check that says no after they signed out doesn't bring their words back", async () => {
  const check = waiting<{ status: number; body: unknown }>();
  const { user } = openGame("/game/change#g1/i1", gameOf("quick"), {
    "GET /api/me": [me("parent"), me("device")],
    "GET /api/games": { body: [] },
    "PUT /api/games/g1/items/*": check.reply,
    "POST /api/auth/sign-out": { status: 204 },
  });
  const press = async (name: string) => {
    await user.click(await screen.findByRole("button", { name }));
  };
  await user.type(await screen.findByLabelText("The question"), ABOUT_AINA);
  await press("Save");
  await press("Back to the game");
  await press("Back to nests");
  expect(kept()).toContain(ABOUT_AINA);
  await press("Sign out");
  await screen.findByRole("heading", { name: "Sign in" });
  await check.answer({ status: 422, body: { detail: "That answer isn't right." } });
  expect(kept()).not.toContain("Aina");
});

test("an idea that comes after they signed out in another tab doesn't bring their words back", async () => {
  window.history.pushState(null, "", `/make#${AINA.id}`);
  const idea = waiting<{ body: unknown }>();
  fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [AINA] },
    "GET /api/children/*": { body: { goals: [] } },
    "GET /api/syllabus/maths?year=3": { body: madeUp(3) },
    "GET /api/builds/left": { body: { left: 7, next_at: null } },
    "POST /api/prompts": idea.reply,
  });
  render(<App />);
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("What should it be about?"), ABOUT_AINA);
  await user.click(await screen.findByRole("button", { name: "Suggest an idea" }));
  expect(kept()).toContain(ABOUT_AINA);
  // Another tab leaves its mark, and the browser tells this one (`keepNotesFresh`).
  localStorage.setItem("learnosaur-signed-out", "just-now");
  dropOldNotes();
  expect(kept()).not.toContain("Aina");
  await idea.answer({ body: { prompt: "Rows of shells on a beach", goals: [] } });
  await screen.findByDisplayValue("Rows of shells on a beach");
  expect(kept()).not.toContain("Aina");
});

test("when the reply to Sign out gets lost, the words are gone all the same", async () => {
  write();
  fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": { body: [AINA] },
    "POST /api/auth/sign-out": () => {
      throw new TypeError("The connection broke");
    },
  });
  render(<App />);
  await userEvent.setup().click(await screen.findByRole("button", { name: "Sign out" }));
  await screen.findByRole("alert");
  expect(kept()).not.toContain("Aina");
});

test("an account that was deleted on another device leaves no words on this one", async () => {
  write();
  fakeServer({ "GET /api/me": me("guest") });
  render(<App />);
  await screen.findByRole("heading", { name: "Sign in" });
  expect(kept()).not.toContain("Aina");
});

test("another family that signs in and leaves before the reply finds no words of the first", async () => {
  write();
  window.history.replaceState(null, "", "/sign-in");
  const reply = waiting<typeof LET_IN>();
  fakeServer({ "GET /api/me": me("device"), "POST /api/auth/sign-in": reply.reply });
  render(<App />);
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Your email"), "dad@mail.com");
  await user.type(screen.getByLabelText("Your password"), "dino-eggs-42");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(kept()).toContain(ABOUT_AINA);
  await user.click(screen.getByRole("link", { name: "Children" }));
  await screen.findByRole("heading", { name: "Type your PIN" });
  expect(kept()).not.toContain("Aina");
  await reply.answer(LET_IN);
  expect(storedKey()).toBeUndefined();
});

test("Sign out never waits for something else that's still being sent", async () => {
  window.history.pushState(null, "", `/make#${AINA.id}`);
  const sending = waiting<{ status: number }>();
  const sent = fakeServer({
    "GET /api/me": [me("parent"), me("device")],
    "GET /api/children": { body: [AINA] },
    "GET /api/children/*": { body: { goals: [] } },
    "GET /api/syllabus/maths?year=3": { body: madeUp(3) },
    "GET /api/builds/left": { body: { left: 7, next_at: null } },
    "POST /api/builds": sending.reply,
    "GET /api/builds/*": { status: 404, body: { detail: "We can't find that game." } },
    "POST /api/auth/sign-out": { status: 204 },
  });
  render(<App />);
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("What should it be about?"), ABOUT_AINA);
  await user.click(await screen.findByRole("button", { name: "Make this game" }));
  // Our own buttons wait for the reply. The browser's doesn't.
  window.history.back();
  await user.click(await screen.findByRole("button", { name: "Sign out" }));
  await screen.findByRole("heading", { name: "Sign in" });
  expect(sent.map(({ route }) => route)).toContain("POST /api/auth/sign-out");
  expect(kept()).not.toContain("Aina");
});

test("tapping Sign out twice, while everything is slow, leaves a sign-in page that works", async () => {
  window.history.pushState(null, "", `/make#${AINA.id}`);
  const sending = waiting<{ status: number; body: unknown }>();
  const leaving = waiting<{ status: number }>();
  const sent = fakeServer({
    "GET /api/me": [me("parent"), me("device")],
    "GET /api/children": { body: [AINA] },
    "GET /api/children/*": { body: { goals: [] } },
    "GET /api/syllabus/maths?year=3": { body: madeUp(3) },
    "GET /api/builds/left": { body: { left: 7, next_at: null } },
    "POST /api/builds": sending.reply,
    "GET /api/builds/*": { status: 404, body: { detail: "We can't find that game." } },
    "POST /api/auth/sign-out": leaving.reply,
    "POST /api/auth/sign-in": { status: 401, body: { detail: "Not right." } },
  });
  render(<App />);
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("What should it be about?"), ABOUT_AINA);
  await user.click(await screen.findByRole("button", { name: "Make this game" }));
  window.history.back();
  const signOut = await screen.findByRole("button", { name: "Sign out" });
  await user.click(signOut);
  await sending.answer({ status: 422, body: { detail: "No." } });
  await user.click(signOut);
  await leaving.answer({ status: 204 });

  await screen.findByRole("heading", { name: "Sign in" });
  await user.type(screen.getByLabelText("Your email"), "parent@demo.test");
  await user.type(screen.getByLabelText("Your password"), "wrong-one");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Not right.");
  expect(sent.filter(({ route }) => route === "POST /api/auth/sign-out")).toHaveLength(1);
});

test("handing the device to a child keeps what the parent is still writing", async () => {
  write();
  fakeServer({
    "GET /api/me": [me("parent"), me("device")],
    "GET /api/children": { body: [AINA] },
    "POST /api/auth/sign-out": { status: 204 },
  });
  render(<App />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Children's area" }));
  await screen.findByRole("heading", { name: "Type your PIN" });
  expect(kept()).toContain(ABOUT_AINA);
});

test.each([
  ["another family", true],
  ["the same family", false],
])("signing in as %s: are the notes gone? %s", async (_, isNew) => {
  write();
  window.history.replaceState(null, "", "/sign-in");
  fakeServer({
    "GET /api/me": me("device"),
    "GET /api/children": { body: [] },
    "POST /api/auth/sign-in": { body: { ...LET_IN.body, is_new_here: isNew } },
  });
  render(<App />);
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Your email"), "dad@mail.com");
  await user.type(screen.getByLabelText("Your password"), "dino-eggs-42");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("button", { name: "Sign out" });
  expect(kept().includes(ABOUT_AINA)).toBe(!isNew);
});

test("a tab that was closed before, and is opened again after someone signed out", () => {
  write();
  dropOldNotes();
  expect(kept()).toContain(ABOUT_AINA);
  const closed = Object.fromEntries(Object.entries(sessionStorage));
  forgetNotes();
  sessionStorage.clear();
  Object.assign(sessionStorage, closed);
  dropOldNotes();
  expect(kept()).not.toContain(ABOUT_AINA);
  // What they write from now on stays
  write();
  dropOldNotes();
  expect(kept()).toContain(ABOUT_AINA);
});

test("whoever still has notes in memory hears that they're gone", () => {
  const heard: string[] = [];
  const stop = onNotesForgotten(() => heard.push("gone"));
  forgetNotes();
  stop();
  forgetNotes();
  expect(heard).toEqual(["gone"]);
});
