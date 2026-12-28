import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { pass } from "../../test/clock";
import { fakePhone } from "../../test/phone";
import { asked, nest, question, sortRight } from "../../test/play";
import { SAMPLES } from "../../test/samples";
import type { SortContent } from "./content";
import { Game } from "./Game";
import { PHRASES } from "./phrases";
import { startWithSound } from "./sounds";

const YEAR_1 = SAMPLES.find(({ content, year }) => content.type === "sort" && year === 1)
  ?.content as SortContent;
const NEST_NAMES = YEAR_1.groups.map(({ label }) => label);
const NO_VOICE = "We can't read aloud just now. Ask a grown-up to read with you.";

beforeEach(startWithSound);
afterEach(startWithSound);

const button = (name: string | RegExp) => screen.getByRole("button", { name });

async function start(
  how?: Parameters<typeof fakePhone>[0],
  content: SortContent = YEAR_1,
  onLeave = vi.fn(),
) {
  const phone = fakePhone(how);
  const user = userEvent.setup();
  const onFinish = vi.fn();
  const page = render(
    <Game
      id="g1"
      title="Little nest, big nest"
      content={content}
      listen
      onFinish={onFinish}
      onLeave={onLeave}
    />,
    { wrapper: StrictMode },
  );
  expect(phone.refused, "sound before any tap").toEqual([]);
  await user.click(button("Play"));
  return { ...page, phone, user, onFinish, onLeave };
}
type Phone = ReturnType<typeof fakePhone>;
const hears = (phone: Phone, texts: string[]) =>
  waitFor(() => {
    expect(phone.texts()).toEqual(texts);
  });

type User = Awaited<ReturnType<typeof start>>["user"];
/** Bring one egg home, and wait until the voice has said what the next one is. */
async function bringOneHome(phone: Phone, user: User) {
  const first = question();
  await user.click(nest(asked(YEAR_1).right));
  await waitFor(() => {
    expect(question()).not.toBe(first);
    expect(phone.texts().at(-1)).toBe(question());
  });
}

test("the first tap starts the voice: the egg, the question, then each nest", async () => {
  const { phone } = await start();
  await hears(phone, [asked(YEAR_1).item.text, PHRASES.whichNest, ...NEST_NAMES]);
  expect(phone.refused).toEqual([]);
});

test("the next eggs only say what they are, because the child knows the rest", async () => {
  const { phone, user } = await start();
  await hears(phone, [question(), PHRASES.whichNest, ...NEST_NAMES]);
  phone.clear();
  await user.click(nest(asked(YEAR_1).right));
  await hears(phone, [question()]);
});

test("everything can be heard, and heard again, without moving an egg", async () => {
  const { phone, user } = await start();
  const { item, wrong } = asked(YEAR_1);
  const whole = [item.text, PHRASES.whichNest, ...NEST_NAMES];
  await hears(phone, whole);
  for (let time = 0; time < 2; time++) {
    phone.clear();
    await user.click(button("Hear the question"));
    await hears(phone, whole);
    for (const label of NEST_NAMES) {
      phone.clear();
      await user.click(button(`Hear "${label}"`));
      await hears(phone, [label]);
    }
    phone.clear();
    await user.click(button("Hear the egg"));
    await hears(phone, [item.text]);
  }
  expect(question()).toBe(item.text);
  expect(screen.queryByText(PHRASES.notQuite)).toBeNull();

  phone.clear();
  await user.click(nest(wrong));
  await hears(phone, [PHRASES.notQuite, item.why]);
  for (let time = 0; time < 2; time++) {
    phone.clear();
    await user.click(button("Hear why"));
    await hears(phone, [PHRASES.notQuite, item.why]);
  }
});

test("the end is spoken too, with the stars, and can be heard again", async () => {
  const { phone, user } = await start();
  await sortRight(user, YEAR_1, YEAR_1.items.length - 1);
  // The last egg is said a moment after it comes. That mustn't be heard as part of the end.
  await waitFor(() => {
    expect(phone.texts().at(-1)).toBe(question());
  });
  phone.clear();
  await user.click(nest(asked(YEAR_1).right));
  await screen.findByRole("heading", { name: PHRASES.everyEggIsHome });
  const all = [PHRASES.everyEggIsHome, PHRASES.threeStars, PHRASES.playAgain, PHRASES.done];
  await hears(phone, all);
  phone.clear();
  await user.click(button("Hear it again"));
  await hears(phone, all);
});

test("in the finish each button is lit while it's read, for a child who can't read it", async () => {
  const { phone, user } = await start();
  await sortRight(user, YEAR_1);
  await screen.findByRole("heading", { name: PHRASES.everyEggIsHome });
  await waitFor(() => {
    expect(phone.isTalking()).toBe(false);
  });
  phone.change({ hold: true });
  await user.click(button("Hear it again"));
  const lit = () => [PHRASES.playAgain, PHRASES.done].filter((it) => "lit" in button(it).dataset);
  const seen: string[][] = [lit()];
  for (let i = 0; i < 3; i++) {
    const said = phone.texts().length;
    phone.endClip();
    await waitFor(() => {
      expect(phone.texts()).toHaveLength(said + 1);
    });
    seen.push(lit());
  }
  expect(seen).toEqual([[], [], [PHRASES.playAgain], [PHRASES.done]]);
});

test("stopping is asked aloud", async () => {
  const { phone, user } = await start();
  await bringOneHome(phone, user);
  phone.clear();
  await user.click(button("Back"));
  const all = [PHRASES.wantToStop, PHRASES.startAgain, PHRASES.keepPlaying, PHRASES.yesStop];
  await hears(phone, all);
  // All of it can be seen too, and going on is still what a careless key does.
  for (const text of all) expect(screen.getByText(text)).toBeInTheDocument();
  expect(button(PHRASES.keepPlaying)).toHaveFocus();
  phone.clear();
  await user.click(button("Hear the question again"));
  await hears(phone, all);
});

test.each([PHRASES.keepPlaying, PHRASES.yesStop])("the voice stops after '%s'", async (answer) => {
  const { phone, user } = await start();
  await bringOneHome(phone, user);
  phone.change({ hold: true });
  phone.clear();
  await user.click(button("Back"));
  await hears(phone, [PHRASES.wantToStop]);
  await user.click(button(answer));
  expect(phone.isTalking()).toBe(false);
});

test("each answer is lit while it's read, for a child who can't read it", async () => {
  const { phone, user } = await start();
  await bringOneHome(phone, user);
  phone.change({ hold: true });
  phone.clear();
  await user.click(button("Back"));
  const lit = () =>
    [PHRASES.keepPlaying, PHRASES.yesStop].filter((it) => "lit" in button(it).dataset);
  await hears(phone, [PHRASES.wantToStop]);
  expect(lit()).toEqual([]);
  phone.endClip();
  await waitFor(() => {
    expect(phone.texts()).toHaveLength(2);
  });
  phone.endClip();
  await waitFor(() => {
    expect(lit()).toEqual([PHRASES.keepPlaying]);
  });
  phone.endClip();
  await waitFor(() => {
    expect(lit()).toEqual([PHRASES.yesStop]);
  });
});

test("without any voice, the stop question says so", async () => {
  const { user } = await start({ server: "refuses", device: "missing" });
  await user.click(nest(asked(YEAR_1).right));
  await user.click(button("Back"));
  expect(await within(screen.getByRole("alertdialog")).findByText(NO_VOICE)).toBeInTheDocument();
});

test("an item with its own way to be read is read that way", async () => {
  const items = YEAR_1.items.map((item) => ({ ...item, say: `The number ${item.text}` }));
  const { phone } = await start({}, { ...YEAR_1, items });
  await waitFor(() => {
    expect(phone.texts()[0]).toBe(`The number ${question()}`);
  });
  expect(phone.texts()).not.toContain(question());
});

test("without the server's voice, the device's own reads the same", async () => {
  const { phone } = await start({ server: "refuses" });
  await hears(phone, [question(), PHRASES.whichNest, ...NEST_NAMES]);
  expect(phone.heard.every(({ by }) => by === "device")).toBe(true);
  expect(screen.queryByText(NO_VOICE)).toBeNull();
});

test("with no voice at all it says so, and can be played to the end", async () => {
  const { user, onFinish, phone } = await start({ server: "refuses", device: "missing" });
  expect(await screen.findByText(NO_VOICE)).toBeInTheDocument();
  await sortRight(user, YEAR_1, 4);
  expect(screen.getByText(NO_VOICE)).toBeInTheDocument();
  phone.change({ server: "speaks" });
  await user.click(button("Hear the question"));
  await waitFor(() => {
    expect(screen.queryByText(NO_VOICE)).toBeNull();
  });
  await sortRight(user, YEAR_1);
  await screen.findByRole("heading", { name: PHRASES.everyEggIsHome });
  expect(onFinish).toHaveBeenCalledTimes(1);
});

test("leaving stops the voice", async () => {
  const { phone, user, unmount } = await start({ hold: true });
  await waitFor(() => {
    expect(phone.isTalking()).toBe(true);
  });
  await user.click(button("Back"));
  unmount();
  expect(phone.isTalking()).toBe(false);
});

test("a move stops the voice, so two things never talk at once", async () => {
  const { phone, user } = await start({ hold: true });
  const { wrong, item } = asked(YEAR_1);
  await user.click(nest(wrong));
  await hears(phone, [item.text, PHRASES.notQuite]);
});

test("with the sound off nothing speaks by itself, but a tap on Hear still does", async () => {
  const { phone, user } = await start();
  await user.click(button("Sound"));
  phone.clear();
  await user.click(nest(asked(YEAR_1).wrong));
  await user.click(nest(asked(YEAR_1).right));
  await pass(20);
  expect(phone.heard).toEqual([]);
  await user.click(button("Hear the question"));
  await waitFor(() => {
    expect(phone.texts()).toContain(question());
  });
});

test("switching the sound off stops the voice at once", async () => {
  const { phone, user } = await start({ hold: true });
  await waitFor(() => {
    expect(phone.isTalking()).toBe(true);
  });
  await user.click(button("Sound"));
  expect(phone.isTalking()).toBe(false);
});
