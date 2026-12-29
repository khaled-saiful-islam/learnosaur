import { expect, test } from "vitest";
import { bankOf, readAddress } from "./address";

const stepOf = (path: string) => path.split("#")[1] ?? "";

test("the address keeps everything a parent chose", () => {
  const asked = {
    childId: "a1",
    year: 5,
    subject: "maths",
    level: "easy",
    words: "50% & more/less",
  } as const;
  expect(readAddress(stepOf(bankOf(asked)))).toEqual(asked);
});

test("what isn't chosen isn't in it", () => {
  expect(bankOf({})).toBe("/bank");
  expect(bankOf({ childId: "a1", year: null, words: "" })).toBe("/bank#child=a1");
});

test("people can type anything there", () => {
  const nothing = { childId: null, year: null, subject: null, level: null, words: "" };
  expect(readAddress("")).toEqual(nothing);
  expect(readAddress("year=7&subject=cooking&level=toString&words=%20")).toEqual(nothing);
  expect(readAddress("%E0%A4%A&&==")).toEqual(nothing);
  expect(readAddress(`words=${"x".repeat(100)}`).words).toHaveLength(80);
});
