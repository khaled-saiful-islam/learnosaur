import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { prepareForOffline } from "./prepareForOffline";

// jsdom has neither of these.
const pretend = (owner: object, name: string, value: unknown) =>
  Object.defineProperty(owner, name, { value, configurable: true });
const load = vi.fn(() => Promise.resolve([]));

beforeEach(() => {
  load.mockClear();
  pretend(document, "fonts", { load });
});
afterEach(() => {
  Reflect.deleteProperty(document, "fonts");
  Reflect.deleteProperty(navigator, "serviceWorker");
});

test("asks the browser to keep the offline page", async () => {
  const register = vi.fn(() => Promise.resolve());
  pretend(navigator, "serviceWorker", { register });
  await prepareForOffline();
  expect(register).toHaveBeenCalledExactlyOnceWith("/sw.js");
});

test("gets the font for messages before one is needed", async () => {
  await prepareForOffline();
  expect(load).toHaveBeenCalledExactlyOnceWith("700 1em Andika");
});

test("the app still opens on an address without https, where browsers don't offer this", async () => {
  await expect(prepareForOffline()).resolves.toBeUndefined();
});

test("the app still opens when the browser refuses", async () => {
  const no = () => Promise.reject(new DOMException("Not here", "SecurityError"));
  pretend(navigator, "serviceWorker", { register: no });
  pretend(document, "fonts", { load: no });
  await expect(prepareForOffline()).resolves.toBeUndefined();
});
