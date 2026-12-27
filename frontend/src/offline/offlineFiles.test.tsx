import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Bronto } from "../ui/art/dinosaurs/Bronto";
import { EGG_SHAPE } from "../ui/art/Egg";
import { Scenery } from "../ui/art/Scenery";

/**
 * The offline page can't use the app's code, because the app isn't there without internet. These
 * tests keep its copies the same as the app's own.
 */

const read = (path: string) => readFileSync(path, "utf8");
const styles = read("src/index.css");
const COLOURS = new Map(
  [...styles.matchAll(/(--color-[\w-]+): (#\w{6});/g)].map(([, name, value]) => [name, value]),
);

/** A drawing on its own, with the colours filled in. */
function asFile(drawing: ReactElement) {
  const svg = renderToStaticMarkup(drawing)
    .replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')
    .replaceAll(/ (class|aria-hidden)="[^"]*"/g, "")
    .replaceAll(/var\((--color-[\w-]+)\)/g, (_, name: string) => COLOURS.get(name) ?? name)
    .replaceAll(/><\/(path|circle)>/g, " />")
    .replaceAll("><", ">\n<");
  return `${svg}\n`;
}

// To make both files again after a drawing changes: npx vitest run src/offline -u
test("the drawings are the app's own", async () => {
  await expect(asFile(<Bronto />)).toMatchFileSnapshot("../../public/offline/dinosaur.svg");
  await expect(asFile(<Scenery sun="middle" />)).toMatchFileSnapshot(
    "../../public/offline/hills.svg",
  );
});

test("the egg is the one in the logo", () => {
  expect(read("public/icons/icon.svg")).toContain(EGG_SHAPE);
  expect(read("public/offline/page.html")).toContain(EGG_SHAPE);
});

test.each([
  ["heading", "bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2"],
  ["reading", "andika/files/andika-latin-400-normal.woff2"],
])("the %s font is the app's own", (name, original) => {
  const copy = readFileSync(`public/offline/${name}.woff2`);
  expect(copy.equals(readFileSync(`node_modules/@fontsource/${original}`))).toBe(true);
});

test.each([
  "public/offline/page.css",
  "public/offline/page.html",
  "public/icons/icon.svg",
  "public/manifest.webmanifest",
  "index.html",
])("%s uses only our colours", (path) => {
  const used = new Set(read(path).match(/(?<=["\s:])#[0-9a-f]{3,8}\b/gi));
  expect(used.size).toBeGreaterThan(0);
  expect([...used].filter((colour) => ![...COLOURS.values()].includes(colour))).toEqual([]);
});

// A browser may have kept a copy of the old offline page, and would store that one again.
test("the worker gets every file from the network, not from the browser's own copies", async () => {
  type Install = (event: { waitUntil: (work: Promise<void>) => void }) => void;
  const listeners = new Map<string, Install>();
  const addAll = vi.fn<(files: Request[]) => Promise<void>>(() => Promise.resolve());
  runInNewContext(read("public/sw.js"), {
    self: {
      addEventListener: (name: string, listener: Install) => listeners.set(name, listener),
      skipWaiting: () => Promise.resolve(),
    },
    caches: { open: () => Promise.resolve({ addAll }) },
    Request: class {
      constructor(
        readonly url: string,
        readonly options: RequestInit,
      ) {
        Object.assign(this, options);
      }
    },
  });
  const work: Promise<void>[] = [];
  listeners.get("install")?.({ waitUntil: (it) => work.push(it) });
  await Promise.all(work);
  const files = addAll.mock.calls.flatMap(([asked]) => asked);
  expect(files.map(({ cache }) => cache)).toEqual(Array(8).fill("reload"));
});

// Without a new version, devices would keep showing the old offline page.
test("the worker's version changes with the files it stores", () => {
  const worker = read("public/sw.js");
  const files = [...worker.matchAll(/"(\/(?:offline|icons)\/[^"]+)"/g)].map(([, path]) => path);
  expect(files).toHaveLength(8);
  const hash = createHash("sha256");
  for (const file of files) hash.update(readFileSync(`public${file ?? ""}`));
  const version = hash.digest("hex").slice(0, 8);
  expect(worker, "put this in public/sw.js").toContain(`VERSION = "${version}"`);
});
