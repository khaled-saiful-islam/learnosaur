import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../App";
import { AINA, DANISH } from "../../test/family";
import { lookAgain } from "../../test/lookAgain";
import { SAMPLES } from "../../test/samples";
import { browserFillsIn } from "../../test/savedPassword";
import { fakeServer, me } from "../../test/server";
import { madeUp } from "../../test/syllabus";

type Family = { id: string };
const LIST = "GET /api/children";
const nest = (name: RegExp) => screen.findByRole("button", { name });
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  window.history.replaceState(null, "", "/parent");
});

/** Open the parent's home. Anything else the test needs from the server goes in `routes`. */
function openHome(children: unknown[], routes: Parameters<typeof fakeServer>[0] = {}) {
  const sent = fakeServer({
    "GET /api/me": me("parent"),
    [LIST]: { body: children },
    ...routes,
  });
  render(<App />);
  return { sent, user: userEvent.setup() };
}

async function fillIn(
  user: ReturnType<typeof userEvent.setup>,
  { nickname = "Aina", dinosaur = "Triceratops", year = "3", pin = "1234" } = {},
) {
  const box = await screen.findByLabelText("Nickname");
  if (nickname) await user.type(box, nickname);
  if (dinosaur) await user.click(screen.getByRole("radio", { name: dinosaur }));
  if (year) await user.click(screen.getByRole("radio", { name: year }));
  if (pin) await user.type(screen.getByLabelText("PIN"), pin);
  await user.click(button("Save"));
}

test("a new parent adds their first child straight away", async () => {
  const { sent, user } = openHome([], {
    [LIST]: [{ body: [] }, { body: [AINA] }],
    "POST /api/children": { status: 201, body: AINA },
  });
  await fillIn(user);
  expect(await nest(/Aina.*Year 3/)).toBeInTheDocument();
  expect(sent.find(({ route }) => route.startsWith("POST"))?.body).toEqual({
    nickname: "Aina",
    avatar: "trike",
    year: 3,
    curriculum: "cambridge-primary",
    pin: "1234",
    id: expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/) as string,
  });
  expect(screen.getByRole("status")).toHaveTextContent("Aina's nest is ready.");
  expect(screen.queryByLabelText("Nickname")).not.toBeInTheDocument();
});

test.each([
  ["a nickname", { nickname: "" }, "Type a nickname."],
  ["a nickname that isn't only spaces", { nickname: "   " }, "Type a nickname."],
  ["a shorter nickname", { nickname: "A".repeat(31) }, "Use 30 letters or fewer."],
  ["a dinosaur", { dinosaur: "" }, "Choose a dinosaur."],
  ["a year", { year: "" }, "Choose a year."],
  ["a PIN", { pin: "" }, "Use 4 digits, from 0 to 9."],
  ["a longer PIN", { pin: "123" }, "Use 4 digits, from 0 to 9."],
  ["a PIN with only digits", { pin: "12a4" }, "Use 4 digits, from 0 to 9."],
])("asks for %s before saving a child", async (_, answers, message) => {
  const { sent, user } = openHome([]);
  await fillIn(user, answers);
  expect(screen.getByText(message)).toBeInTheDocument();
  expect(document.activeElement).toHaveAccessibleDescription(new RegExp(message));
  expect(sent.some(({ route }) => route.startsWith("POST"))).toBe(false);
});

test("the nest shows the new child while the parent is still choosing", async () => {
  const { user } = openHome([]);
  await user.type(await screen.findByLabelText("Nickname"), "Zara");
  await user.click(screen.getByRole("radio", { name: "Stegosaurus" }));
  const zara = await nest(/Zara/);
  expect(within(zara).getByTestId("avatar")).toHaveAttribute("data-avatar", "stego");
});

test("only Years 1 to 6 and the six dinosaurs are offered", async () => {
  openHome([]);
  const inGroup = (name: string) =>
    within(screen.getByRole("radiogroup", { name }))
      .getAllByRole("radio")
      .map((radio) => (radio as HTMLInputElement).value);
  await screen.findByLabelText("Nickname");
  expect(inGroup("Year at school")).toEqual(["1", "2", "3", "4", "5", "6"]);
  expect(inGroup("Dinosaur")).toEqual(["trike", "rex", "stego", "bronto", "ptero", "ankylo"]);
  expect(screen.getByText(/Cambridge Primary/)).toBeInTheDocument();
});

test("a second child can be added, or not", async () => {
  const { user } = openHome([AINA]);
  await user.click(await nest(/Add a child/));
  expect(screen.getByRole("heading", { name: "Who else will play?" })).toHaveFocus();
  await user.click(button("Cancel"));
  expect(screen.queryByLabelText("Nickname")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Aina" })).toHaveFocus();
});

test("two children is the most", async () => {
  openHome([AINA, DANISH]);
  expect(await nest(/Danish.*Year 5/)).toBeInTheDocument();
  expect(screen.queryByText(/Add a child/)).not.toBeInTheDocument();
});

test("says so if the last place was just taken, and keeps what was typed", async () => {
  const detail = "You can add up to 2 children.";
  const { user } = openHome([], { "POST /api/children": { status: 409, body: { detail } } });
  await fillIn(user);
  expect(await screen.findByRole("alert")).toHaveTextContent(detail);
  expect(screen.getByLabelText("Nickname")).toHaveValue("Aina");
  expect(screen.getByRole("radio", { name: "Triceratops" })).toBeChecked();
});

test("saving again after a lost reply is about the same child", async () => {
  const { sent, user } = openHome([], {
    "POST /api/children": [
      { status: 500, body: { detail: "Something went wrong." } },
      { status: 201, body: AINA },
    ],
  });
  await fillIn(user);
  await screen.findByRole("alert");
  await user.click(button("Save"));
  const ids = () =>
    sent.flatMap(({ route, body }) => (route.startsWith("POST") ? [(body as Family).id] : []));
  await waitFor(() => {
    expect(ids()).toHaveLength(2);
  });
  expect(ids()[0]).toBe(ids()[1]);
});

test("a child who was saved after all isn't replaced by the next one", async () => {
  const { sent, user } = openHome([], {
    [LIST]: () => ({ body: arrived ? [{ ...AINA, id: arrived }] : [] }),
    "POST /api/children": { status: 500, body: { detail: "We can't reach Learnosaur." } },
  });
  let arrived = "";
  await fillIn(user);
  await screen.findByRole("alert");
  const post = sent.find(({ route }) => route === "POST /api/children");
  arrived = (post?.body as Family).id;
  lookAgain();
  expect(await screen.findByRole("heading", { name: "Aina" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Aina's nest is ready.");
  await user.click(await nest(/Add a child/));
  expect(screen.getByLabelText("Nickname")).toHaveValue("");
  await fillIn(user);
  await screen.findByRole("alert");
  const last = sent.filter(({ route }) => route === "POST /api/children").at(-1);
  expect((last?.body as Family).id).not.toBe(arrived);
});

test("tapping the open nest again keeps what's typed", async () => {
  const { user } = openHome([AINA]);
  await user.click(await nest(/Add a child/));
  await user.type(screen.getByLabelText("Nickname"), "Zara");
  await user.click(await nest(/Zara/));
  expect(screen.getByLabelText("Nickname")).toHaveValue("Zara");
  expect(await nest(/Zara/)).toBeInTheDocument();
});

test("a new family has nothing to cancel", async () => {
  openHome([]);
  await screen.findByRole("heading", { name: "Tell us about your child" });
  expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
});

test("a parent changes a child's details", async () => {
  const older = { ...AINA, nickname: "Aina S", avatar: "ankylo", year: 4 };
  const { sent, user } = openHome([], {
    [LIST]: [{ body: [AINA] }, { body: [older] }],
    "PATCH /api/children/a1": { body: older },
  });
  await user.click(await screen.findByRole("button", { name: "Change details" }));
  expect(screen.getByLabelText("Nickname")).toHaveValue("Aina");
  expect(screen.queryByLabelText("PIN")).not.toBeInTheDocument();
  await user.type(screen.getByLabelText("Nickname"), " S");
  await user.click(screen.getByRole("radio", { name: "Ankylosaurus" }));
  await user.click(screen.getByRole("radio", { name: "4" }));
  await user.click(button("Save"));
  expect(await nest(/Aina S.*Year 4/)).toBeInTheDocument();
  expect(sent.find(({ route }) => route.startsWith("PATCH"))?.body).toEqual({
    nickname: "Aina S",
    avatar: "ankylo",
    year: 4,
  });
  expect(screen.getByRole("status")).toHaveTextContent("Saved.");
  await user.click(button("Delete"));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

// The other parent may be changing the same child on their own phone.
test("only what this parent changed is sent, even after the list was loaded again", async () => {
  const { sent, user } = openHome([], {
    [LIST]: [{ body: [AINA] }, { body: [{ ...AINA, year: 4 }] }],
    "PATCH /api/children/a1": { body: AINA },
  });
  await user.click(await screen.findByRole("button", { name: "Change details" }));
  lookAgain();
  await nest(/Aina.*Year 4/);
  await user.type(screen.getByLabelText("Nickname"), " S");
  await user.click(button("Save"));
  await screen.findByText("Saved.");
  expect(sent.find(({ route }) => route.startsWith("PATCH"))?.body).toEqual({
    nickname: "Aina S",
  });
});

// The first save may have worked, even though its reply never came.
test("an answer that was changed back is sent too", async () => {
  const { sent, user } = openHome([AINA], {
    "PATCH /api/children/a1": [{ status: 502 }, { body: AINA }],
  });
  await user.click(await screen.findByRole("button", { name: "Change details" }));
  await user.click(screen.getByRole("radio", { name: "4" }));
  await user.click(button("Save"));
  await screen.findByRole("alert");
  await user.click(screen.getByRole("radio", { name: "3" }));
  await user.click(button("Save"));
  await screen.findByText("Saved.");
  const saves = sent.filter(({ route }) => route.startsWith("PATCH"));
  expect(saves.map(({ body }) => body)).toEqual([{ year: 4 }, { year: 3 }]);
});

test("the first child added on another device doesn't take a parent away from typing", async () => {
  const { user } = openHome([], { [LIST]: [{ body: [] }, { body: [DANISH] }] });
  await user.type(await screen.findByLabelText("Nickname"), "Zar");
  lookAgain();
  await nest(/Danish/);
  expect(screen.getByLabelText("Nickname")).toHaveFocus();
  await user.keyboard("a");
  expect(screen.getByLabelText("Nickname")).toHaveValue("Zara");
});

test("a parent sets a new PIN", async () => {
  const { sent, user } = openHome([AINA, DANISH], {
    "PUT /api/children/d2/pin": { status: 204 },
  });
  await user.click(await nest(/Danish/));
  await user.click(button("New PIN"));
  await user.type(screen.getByLabelText("New PIN"), "25x");
  await user.click(button("Save"));
  expect(screen.getByText("Use 4 digits, from 0 to 9.")).toBeInTheDocument();
  expect(sent.some(({ route }) => route.startsWith("PUT"))).toBe(false);
  await user.clear(screen.getByLabelText("New PIN"));
  await user.type(screen.getByLabelText("New PIN"), "2580");
  await user.click(button("Save"));
  await waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent("Danish has a new PIN.");
  });
  expect(sent).toContainEqual({ route: "PUT /api/children/d2/pin", body: { pin: "2580" } });
});

test("deleting a child asks first, by name", async () => {
  const { sent, user } = openHome([], {
    [LIST]: [{ body: [AINA, DANISH] }, { body: [DANISH] }],
    "DELETE /api/children/a1": { status: 204 },
  });
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  expect(screen.getByRole("heading", { name: "Delete Aina?" })).toHaveFocus();
  await user.click(button("Keep Aina"));
  expect(sent.some(({ route }) => route.startsWith("DELETE"))).toBe(false);

  await user.click(button("Delete"));
  await user.click(button("Delete Aina"));
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: /Aina/ })).not.toBeInTheDocument();
  });
  expect(await nest(/Add a child/)).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Aina's nest is deleted.");
  expect(screen.getByRole("heading", { name: "Danish" })).toHaveFocus();
});

test("after deleting the only child, the parent can add one", async () => {
  const { user } = openHome([], {
    [LIST]: [{ body: [AINA] }, { body: [] }],
    "DELETE /api/children/a1": { status: 204 },
  });
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  await user.click(button("Delete Aina"));
  expect(await screen.findByRole("heading", { name: "Tell us about your child" })).toHaveFocus();
});

test("says so when a child couldn't be deleted", async () => {
  const { user } = openHome([AINA], {
    "DELETE /api/children/a1": { status: 500, body: { detail: "Something went wrong." } },
  });
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  await user.click(button("Delete Aina"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  expect(await nest(/Aina.*Year 3/)).toBeInTheDocument();
});

test("cancelling puts the nest back as it was", async () => {
  const { user } = openHome([AINA, DANISH]);
  await user.click(await screen.findByRole("button", { name: "Change details" }));
  await user.type(screen.getByLabelText("Nickname"), "bel");
  expect(await nest(/Ainabel/)).toBeInTheDocument();
  await user.click(button("Cancel"));
  expect(screen.queryByText("Ainabel")).not.toBeInTheDocument();
  await user.click(button("Change details"));
  await user.type(screen.getByLabelText("Nickname"), "bel");
  await user.click(await nest(/Danish/));
  expect(screen.queryByText("Ainabel")).not.toBeInTheDocument();
});

test("unsaved changes never show on another child's nest", async () => {
  const { user } = openHome([], { [LIST]: [{ body: [AINA, DANISH] }, { body: [DANISH] }] });
  await user.click(await nest(/Aina/));
  await user.click(button("Change details"));
  await user.type(screen.getByLabelText("Nickname"), "bel");
  lookAgain();
  await waitFor(() => {
    expect(screen.queryByText("Ainabel")).not.toBeInTheDocument();
  });
  expect(await nest(/Danish.*Year 5/)).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("That nest was deleted somewhere else.");
  expect(screen.getByRole("heading", { name: "Danish" })).toBeInTheDocument();
});

test("a child being added never shows on a nest that was filled somewhere else", async () => {
  const { user } = openHome([], { [LIST]: [{ body: [AINA] }, { body: [AINA, DANISH] }] });
  await user.click(await nest(/Add a child/));
  await user.type(screen.getByLabelText("Nickname"), "Zara");
  lookAgain();
  expect(await nest(/Danish/)).toBeInTheDocument();
  expect(screen.queryByText("Zara")).not.toBeInTheDocument();
  expect(await nest(/Aina.*Year 3/)).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Two children is the most");
});

test("only signing out works while something is being saved", async () => {
  let answer = () => {};
  const slow = new Promise<void>((resolve) => {
    answer = resolve;
  });
  const { sent, user } = openHome([AINA, DANISH], {
    "DELETE /api/children/a1": () => slow.then(() => ({ status: 500, body: { detail: "No." } })),
  });
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  await user.click(button("Delete Aina"));
  for (const name of ["Keep Aina", "Deleting…", "Children's area"]) await user.click(button(name));
  for (const name of ["Sign out", "Forget this device"])
    expect(button(name)).toHaveAttribute("aria-disabled", "false");
  await user.click(await nest(/Danish/));
  expect(screen.getByRole("heading", { name: "Delete Aina?" })).toBeInTheDocument();
  expect(button("Deleting…")).toBeInTheDocument();
  expect(sent.filter(({ route }) => !route.startsWith("GET"))).toHaveLength(1);
  answer();
  expect(await screen.findByRole("alert")).toHaveTextContent("No.");
  await user.click(button("Keep Aina"));
  expect(screen.getByRole("heading", { name: "Aina" })).toHaveFocus();
});

test("what's typed can't change while it's being saved", async () => {
  let answer = () => {};
  const slow = new Promise<void>((resolve) => {
    answer = resolve;
  });
  const { user } = openHome([AINA], {
    "PATCH /api/children/a1": () => slow.then(() => ({ status: 500, body: { detail: "No." } })),
  });
  await user.click(await screen.findByRole("button", { name: "Change details" }));
  await user.click(button("Save"));
  await user.type(screen.getByLabelText("Nickname"), "bel");
  expect(screen.getByLabelText("Nickname")).toHaveValue("Aina");
  answer();
  await screen.findByRole("alert");
  await user.type(screen.getByLabelText("Nickname"), "bel");
  expect(screen.getByLabelText("Nickname")).toHaveValue("Ainabel");
});

test.each(["Muhammad Danish Hakimi bin Azl", "小明🦖", "عائشة"])(
  "the nickname %s shows in full",
  async (nickname) => {
    openHome([{ ...AINA, nickname }]);
    const sign = within(await nest(/Year 3/)).getByText(nickname);
    expect(sign.tagName).toBe("BDI");
    expect(screen.getByRole("heading", { name: nickname })).toBeInTheDocument();
  },
);

test("signing out in another tab takes the names away here too", async () => {
  openHome([AINA], { "GET /api/me": [me("parent"), me("guest")] });
  await nest(/Aina/);
  lookAgain();
  await waitFor(() => {
    expect(screen.queryByText("Aina")).not.toBeInTheDocument();
  });
  expect(await screen.findByLabelText("Your password")).toBeInTheDocument();
});

test("coming back shows changes made on another device", async () => {
  openHome([], { [LIST]: [{ body: [AINA] }, { body: [AINA, DANISH] }] });
  await nest(/Aina/);
  lookAgain();
  expect(await nest(/Danish/)).toBeInTheDocument();
});

test("losing the internet for a moment doesn't lose what was typed", async () => {
  const { user } = openHome([]);
  await user.type(await screen.findByLabelText("Nickname"), "Zara");
  const tries = vi.fn(() => Promise.reject(new TypeError("Failed to fetch")));
  vi.stubGlobal("fetch", tries);
  lookAgain();
  await waitFor(() => {
    // Who this is, the children and the games
    expect(tries).toHaveBeenCalledTimes(3);
  });
  expect(screen.getByLabelText("Nickname")).toHaveValue("Zara");
});

test("the parent area closes when the server says it's locked", async () => {
  const locked = { status: 403, body: { detail: "You can't open this from here." } };
  const { user } = openHome([AINA], {
    "GET /api/me": [me("parent"), me("device")],
    "PATCH /api/children/a1": locked,
  });
  await user.click(await screen.findByRole("button", { name: "Change details" }));
  await user.click(button("Save"));
  expect(await screen.findByLabelText("Your password")).toBeInTheDocument();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
});

test("looking again at a home that has just locked closes it", async () => {
  openHome([], {
    "GET /api/me": [me("parent"), me("parent"), me("device")],
    [LIST]: [{ body: [AINA] }, { status: 403, body: { detail: "You can't open this from here." } }],
  });
  await nest(/Aina/);
  lookAgain();
  expect(await screen.findByLabelText("Your password")).toBeInTheDocument();
  expect(screen.queryByText("Aina")).not.toBeInTheDocument();
});

test("offers to try again when the children can't be loaded", async () => {
  const { user } = openHome([], {
    [LIST]: [{ status: 500, body: { detail: "Something went wrong." } }, { body: [AINA] }],
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  await user.click(button("Try again"));
  expect(await nest(/Aina/)).toBeInTheDocument();
});

test("the children's area opens once there's a child, and closes this one", async () => {
  const { sent, user } = openHome([AINA], {
    "GET /api/me": [me("parent"), me("device")],
    "POST /api/auth/sign-out": { status: 204 },
  });
  await user.click(await screen.findByRole("button", { name: "Children's area" }));
  expect(await screen.findByRole("heading", { name: "Type your PIN" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/play");
  expect(sent.map(({ route }) => route)).toContain("POST /api/auth/sign-out");
});

test("says so when the device couldn't be handed over", async () => {
  const { user } = openHome([AINA], {
    "POST /api/auth/sign-out": { status: 500, body: { detail: "Something went wrong." } },
  });
  await user.click(await screen.findByRole("button", { name: "Children's area" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
});

test("a parent can decide to keep their account", async () => {
  const { user } = openHome([AINA]);
  await user.click(await screen.findByRole("button", { name: "Delete account" }));
  await user.click(button("Keep my account"));
  expect(screen.getByRole("heading", { name: "Your account" })).toHaveFocus();
  expect(button("Sign out")).toBeInTheDocument();
});

test("there's no children's area without children", async () => {
  openHome([]);
  await screen.findByLabelText("Nickname");
  expect(screen.queryByRole("button", { name: "Children's area" })).not.toBeInTheDocument();
});

test("deleting the account needs the password", async () => {
  const { sent, user } = openHome([AINA], {
    "GET /api/me": [me("parent"), me("parent"), me("guest")],
    "DELETE /api/account": [
      { status: 401, body: { detail: "That password isn't right." } },
      { status: 204 },
    ],
  });
  await user.click(await screen.findByRole("button", { name: "Delete account" }));
  expect(screen.getByRole("heading", { name: "Delete your account?" })).toHaveFocus();
  await user.click(button("Delete everything"));
  expect(screen.getByLabelText("Your password")).toBeInvalid();
  browserFillsIn(screen.getByLabelText("Your password"), "dino-eggs-42");
  await user.click(button("Delete everything"));
  expect(screen.getByText(/^Type your password yourself\./)).toBeInTheDocument();
  await user.type(screen.getByLabelText("Your password"), "wrong-one!");
  await user.click(button("Delete everything"));
  expect(await screen.findByRole("alert")).toHaveTextContent("That password isn't right.");
  expect(screen.getByLabelText("Your password")).toHaveValue("");
  await user.type(screen.getByLabelText("Your password"), "dino-eggs-42");
  await user.click(button("Delete everything"));
  await waitFor(() => {
    expect(screen.queryByText("Aina")).not.toBeInTheDocument();
  });
  expect(sent.filter(({ route }) => route === "DELETE /api/account").at(-1)?.body).toEqual({
    password: "dino-eggs-42",
  });
});

test("no button is there to tap until it's where it will stay", async () => {
  let arrive = () => {};
  const slow = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  fakeServer({
    "GET /api/me": me("parent"),
    "GET /api/children": () => slow.then(() => ({ body: [AINA] })),
  });
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Your nests" })).toBeInTheDocument();
  expect(screen.queryAllByRole("button")).toEqual([]);
  arrive();
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
});

/** What pressing Back does, on the page or in the browser. */
const WAYS_BACK = {
  "the page's own button": async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(await screen.findByRole("button", { name: "Back to nests" })),
  "the browser's button": () => {
    act(() => {
      window.history.back();
    });
  },
};
const openNest = async () =>
  (await screen.findAllByRole("button", { pressed: true })).map(({ textContent }) => textContent);

test.each(
  Object.entries(WAYS_BACK).flatMap(([way, goBack]) =>
    [/What Danish learns/, /Rounding nests/].map((to) => ({ way, goBack, to })),
  ),
)("Danish's nest is still open after $to and back, with $way", async ({ goBack, to }) => {
  const [game] = SAMPLES.filter(({ title }) => title === "Rounding nests");
  const shared = { ...game, id: "g1", type: game?.content.type, shared_with: [DANISH.id] };
  const { user } = openHome([AINA, DANISH], {
    "GET /api/games": { body: [shared] },
    "GET /api/games/g1": { body: { ...shared, listen: false } },
    "GET /api/syllabus/maths?year=5": { body: madeUp(5) },
    [`GET /api/children/${DANISH.id}/progress?subject=maths`]: { body: { goals: [] } },
  });
  await user.click(await nest(/Danish/));
  await user.click(await screen.findByRole("link", { name: to }));
  await screen.findByRole("button", { name: "Back to nests" });
  await goBack(user);
  expect(await screen.findByRole("heading", { name: "Danish" })).toBeVisible();
  expect(await openNest()).toEqual([expect.stringMatching(/^Danish/)]);
});

test("the nest that's open is still open after a reload", async () => {
  const { user } = openHome([AINA, DANISH]);
  await user.click(await nest(/Danish/));
  cleanup();
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Danish" })).toBeVisible();
  // They found it open. Nobody asked to be brought to it.
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
});

test("opening nests is no step in the browser's history", async () => {
  const { user } = openHome([AINA, DANISH]);
  const before = window.history.length;
  await user.click(await nest(/Danish/));
  await user.click(await nest(/Aina/));
  expect(window.history).toHaveLength(before);
});

test("an address with a nest that's gone opens the first one", async () => {
  window.history.replaceState(null, "", "/parent#somebody");
  openHome([AINA, DANISH]);
  expect(await openNest()).toEqual([expect.stringMatching(/^Aina/)]);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

test("after a child is deleted, a reload opens the other nest", async () => {
  const { user } = openHome([AINA, DANISH], {
    [LIST]: [{ body: [AINA, DANISH] }, { body: [AINA] }],
    "DELETE /api/children/d2": { status: 204 },
  });
  await user.click(await nest(/Danish/));
  await user.click(button("Delete"));
  await user.click(button("Delete Danish"));
  expect(await screen.findByText(/nest is deleted/)).toBeVisible();
  expect(window.location.hash).toBe(`#${AINA.id}`);
});

test("a new child never gets the ID of a nest that's gone", async () => {
  window.history.replaceState(null, "", "/parent#somebody");
  const { sent, user } = openHome([], { "POST /api/children": { status: 201, body: AINA } });
  await fillIn(user);
  const added = sent.find(({ route }) => route.startsWith("POST"))?.body;
  expect(added).toMatchObject({ id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string });
});
