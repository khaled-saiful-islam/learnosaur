import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

/** index.html, as people get it. */
function builtPage() {
  const folder = mkdtempSync(join(tmpdir(), "learnosaur-"));
  try {
    execFileSync("npx", ["vite", "build", "--outDir", folder, "--logLevel", "error"]);
    return readFileSync(join(folder, "index.html"), "utf8");
  } finally {
    rmSync(folder, { recursive: true });
  }
}

// The browser paints nothing until a styles file arrives, not even the message in index.html.
test("the built page needs only one file to open: the app's code", () => {
  const page = builtPage();
  expect(page.match(/<script [^>]*src=/g)).toHaveLength(1);
  expect(page).not.toContain('rel="stylesheet"');
  expect(page, "the app's own styles").toContain("--color-");
  expect(page).toContain("We can't find the internet");
});
