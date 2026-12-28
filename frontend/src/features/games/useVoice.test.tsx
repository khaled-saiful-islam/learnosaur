import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakePhone } from "../../test/phone";
import { useVoice } from "./useVoice";

type Phone = ReturnType<typeof fakePhone>;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const pass = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

/** A game that someone has started with a tap. */
function openVoice(options?: Parameters<typeof fakePhone>[0]) {
  const phone = fakePhone(options);
  const hook = renderHook(({ id }) => useVoice(id), {
    initialProps: { id: "g1" },
    wrapper: StrictMode,
  });
  const voice = () => hook.result.current;
  act(() => {
    phone.tap(() => {
      voice().unlock();
    });
  });
  const say = (text: string | string[]) => {
    act(() => {
      voice().say(text);
    });
  };
  return { ...hook, phone, voice, say };
}

const end = async (phone: Phone) => {
  act(() => {
    phone.endClip();
  });
  await pass(0);
};

test("the server's voice says it, and the screen knows what's being said", async () => {
  const { phone, voice, say } = openVoice({ hold: true });
  expect(voice()).toMatchObject({ canSpeak: true, speaking: null });
  say("3 × 4 = 12 & more?");
  await pass(0);
  expect(phone.heard).toEqual([{ by: "server", text: "3 × 4 = 12 & more?" }]);
  expect(phone.games).toEqual(["g1"]);
  expect(voice().speaking).toBe("3 × 4 = 12 & more?");
  await end(phone);
  expect(voice()).toMatchObject({ canSpeak: true, speaking: null });
});

test("several things are said one after another", async () => {
  const { phone, voice, say } = openVoice({ hold: true });
  say(["One", "Two", "Three"]);
  await pass(0);
  for (const text of ["One", "Two", "Three"]) {
    expect(voice().speaking).toBe(text);
    expect(phone.texts().at(-1)).toBe(text);
    await end(phone);
  }
  expect(voice().speaking).toBeNull();
  expect(phone.heard).toHaveLength(3);
});

test("the next thing stops what's being said, and the rest of it", async () => {
  const { phone, voice, say } = openVoice({ hold: true });
  say(["One", "Two"]);
  await pass(0);
  say("New");
  await pass(0);
  expect(voice().speaking).toBe("New");
  await end(phone);
  await pass(60_000);
  expect(phone.texts()).toEqual(["One", "New"]);
});

test.each(["refuses", "hangs", "stalls"] as const)(
  "when the server %s, the device's own voice says it",
  async (server) => {
    const { phone, voice, say } = openVoice({ server });
    say(["One", "Two"]);
    await pass(12_000);
    const byDevice = phone.heard.filter(({ by }) => by === "device");
    expect(byDevice.map(({ text }) => text)).toEqual(["One", "Two"]);
    expect(voice()).toMatchObject({ canSpeak: true, speaking: null });
  },
);

test("after a failure the device speaks for a while, so nobody waits every time", async () => {
  const { phone, say } = openVoice({ server: "hangs" });
  say("One");
  await pass(8_000);
  say("Two");
  await pass(10);
  expect(phone.texts()).toEqual(["One", "Two"]);
  phone.change({ server: "speaks" });
  await pass(60_000);
  say("Three");
  await pass(10);
  expect(phone.heard.at(-1)).toEqual({ by: "server", text: "Three" });
});

test.each(["missing", "silent", "fails"] as const)(
  "with no voice anywhere (the device's is %s) the screen can say so, until one works again",
  async (device) => {
    const { phone, voice, say } = openVoice({ server: "refuses", device });
    say(["One", "Two"]);
    await pass(10_000);
    expect(phone.heard).toEqual([]);
    expect(voice()).toMatchObject({ canSpeak: false, speaking: null });
    // Straight away, not after the pause: there's no other voice to wait with.
    phone.change({ server: "speaks" });
    say("Three");
    await pass(10);
    expect(phone.texts()).toEqual(["Three"]);
    expect(voice().canSpeak).toBe(true);
  },
);

test("stopping is silence, not a missing voice", async () => {
  const { phone, voice, say } = openVoice({ hold: true });
  say(["One", "Two"]);
  await pass(0);
  act(() => {
    voice().stop();
  });
  await pass(60_000);
  expect(phone.texts()).toEqual(["One"]);
  expect(voice()).toMatchObject({ canSpeak: true, speaking: null });
});

test.each(["server", "device"] as const)("leaving stops the %s's voice", async (who) => {
  const { phone, unmount, say } = openVoice({
    hold: true,
    server: who === "server" ? "speaks" : "refuses",
  });
  say(["One", "Two"]);
  await pass(0);
  expect(phone.isTalking()).toBe(true);
  unmount();
  expect(phone.isTalking()).toBe(false);
  phone.endClip();
  await pass(60_000);
  expect(phone.texts()).toEqual(["One"]);
});

test("it stops when the phone is locked or another app is opened", async () => {
  const { phone, voice, say } = openVoice({ hold: true });
  say(["One", "Two"]);
  await pass(0);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await pass(60_000);
  expect(voice().speaking).toBeNull();
  expect(phone.texts()).toEqual(["One"]);
  // What was going to be said a moment later isn't either.
  say(["Three"]);
  await pass(60_000);
  expect(phone.texts()).toEqual(["One"]);
  expect(voice().canSpeak).toBe(true);
});

test("another game's words come from that game", async () => {
  const { phone, rerender, say } = openVoice();
  rerender({ id: "g2" });
  act(() => {
    phone.tap(() => {
      say("One");
    });
  });
  await pass(10);
  expect(phone.games).toEqual(["g2"]);
});

test("without a tap a phone says nothing, and the screen is told", async () => {
  const phone = fakePhone();
  const { result } = renderHook(() => useVoice("g1"));
  act(() => {
    result.current.say("One");
  });
  await pass(10_000);
  expect(phone.heard).toEqual([]);
  expect(result.current.canSpeak).toBe(false);
});

// Chrome on a Mac never speaks again, on any page, if its voice is stopped before it has begun.
test("a child who taps quickly still hears the last thing", async () => {
  const { phone, voice, say } = openVoice({ server: "refuses", hold: true });
  say("One");
  await pass(0);
  await end(phone);
  phone.clear();
  for (const text of ["Two", "Three", "Four", "Five"]) say(text);
  await pass(10);
  expect(phone.texts().at(-1)).toBe("Five");
  expect(voice()).toMatchObject({ canSpeak: true, speaking: "Five" });
  await end(phone);
  expect(voice().speaking).toBeNull();
});

test("something stopped before it began is never said, and the next thing is", async () => {
  const { phone, voice, say, unmount } = openVoice({ server: "refuses", hold: true });
  say("One");
  await pass(0);
  await end(phone);
  say("Two");
  act(() => {
    voice().stop();
  });
  await pass(10);
  expect(phone.isTalking()).toBe(false);
  say("Three");
  await pass(10);
  expect(phone.texts().at(-1)).toBe("Three");
  say("Four");
  unmount();
  await pass(10);
  expect(phone.isTalking()).toBe(false);
});
