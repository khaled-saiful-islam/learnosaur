import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";

/** The app as people get it: index.html, and the names and words of all its files. */
function build() {
  const folder = mkdtempSync(join(tmpdir(), "learnosaur-"));
  try {
    execFileSync("npx", ["vite", "build", "--outDir", folder, "--logLevel", "error"]);
    const files = readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((file) => file.isFile())
      .map(({ parentPath, name }) => join(parentPath, name));
    return {
      page: readFileSync(join(folder, "index.html"), "utf8"),
      names: files.map((file) => file.slice(folder.length + 1)),
      words: files
        .filter((file) => /\.(html|js|css)$/.test(file))
        .map((file) => readFileSync(file, "utf8")),
    };
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** Once for all of them. It takes long when the computer is busy. */
let built: ReturnType<typeof build>;
beforeAll(() => {
  built = build();
}, 30_000);

// The browser paints nothing until a styles file arrives, not even the message in index.html.
test("the built page needs only one file to open: the app's code", () => {
  const { page } = built;
  expect(page.match(/<script [^>]*src=/g)).toHaveLength(1);
  expect(page).not.toContain('rel="stylesheet"');
  expect(page, "the app's own styles").toContain("--color-");
  expect(page).toContain("We can't find the internet");
});

// It's for whoever builds the games. It has test games on it, with their answers.
test("the page to try every game is never part of what people get", () => {
  const { names, words } = built;
  expect(names).toContain("index.html");
  expect(names.filter((name) => name.includes("try") || name.includes("sample"))).toEqual([]);
  expect(readFileSync("try/index.html", "utf8")).toContain("Try the games");
  for (const text of words) {
    expect(text).not.toContain("Try the games");
    expect(text).not.toContain("Rounding nests");
  }
});
