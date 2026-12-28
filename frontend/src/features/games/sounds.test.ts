import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakePhone } from "../../test/phone";
import { startWithSound, useSounds } from "./sounds";

beforeEach(startWithSound);
afterEach(startWithSound);

function openSounds() {
  const phone = fakePhone();
  const hook = renderHook(() => useSounds());
  return { phone, hook, sounds: () => hook.result.current };
}

test("nothing is played before a tap, and something after it", () => {
  const { phone, sounds } = openSounds();
  sounds().play("right");
  expect(phone.notes).toEqual([]);
  phone.tap(() => {
    sounds().unlock();
  });
  sounds().play("right");
  expect(phone.notes.length).toBeGreaterThan(0);
});

test("each right move sounds a little higher, so the round becomes a tune", () => {
  const { phone, sounds } = openSounds();
  phone.tap(() => {
    sounds().unlock();
  });
  // As many as the biggest game has
  const firstNotes = Array.from({ length: 24 }, (_, step) => {
    phone.notes.length = 0;
    sounds().play("right", step);
    return phone.notes[0] ?? 0;
  });
  const drops = firstNotes.filter((note, i) => i > 0 && note <= (firstNotes[i - 1] ?? 0));
  expect(drops, "a long game climbs twice").toHaveLength(1);
  expect(firstNotes.at(-1)).toBeGreaterThan(firstNotes[0] ?? Infinity);
  // Higher than this hurts small ears on a phone's speaker.
  expect(Math.max(...firstNotes)).toBeLessThan(2100);
});

test("each star has its own note", () => {
  const { phone, sounds } = openSounds();
  phone.tap(() => {
    sounds().unlock();
  });
  const notesFor = (stars: number) => {
    phone.notes.length = 0;
    sounds().play("finish", stars);
    return phone.notes.length;
  };
  const [one, two, three] = [notesFor(1), notesFor(2), notesFor(3)];
  expect(one).toBeGreaterThan(0);
  expect(two - one).toBe(three - two);
  expect(two).toBeGreaterThan(one);
});

test("switched off, it stays off in the next game too, until someone switches it on", () => {
  const { phone, hook, sounds } = openSounds();
  phone.tap(() => {
    sounds().unlock();
  });
  act(() => {
    sounds().toggle();
  });
  expect(sounds().on).toBe(false);
  sounds().play("finish");
  expect(phone.notes).toEqual([]);
  hook.unmount();
  const next = renderHook(() => useSounds());
  expect(next.result.current.on).toBe(false);
  act(() => {
    next.result.current.toggle();
  });
  next.result.current.play("finish");
  expect(phone.notes.length).toBeGreaterThan(0);
});

test("a device without sound can still be played", () => {
  fakePhone();
  vi.stubGlobal("AudioContext", undefined);
  const { result } = renderHook(() => useSounds());
  expect(() => {
    result.current.unlock();
    result.current.play("wrong");
  }).not.toThrow();
});
