import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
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
  phone.clear();
  await user.click(nest(asked(YEAR_1).right));
  await screen.findByRole("heading", { name: PHRASES.everyEggIsHome });
  await hears(phone, [PHRASES.everyEggIsHome, PHRASES.threeStars]);
  phone.clear();
  await user.click(button("Hear it again"));
  await hears(phone, [PHRASES.everyEggIsHome, PHRASES.threeStars]);
});

test("stopping is asked aloud", async () => {
  const { phone, user } = await start();
  await user.click(nest(asked(YEAR_1).right));
  await hears(phone, [...phone.texts()]);
  phone.clear();
  await user.click(button("Back"));
  await hears(phone, [PHRASES.wantToStop]);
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
  await new Promise((resolve) => setTimeout(resolve, 20));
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
