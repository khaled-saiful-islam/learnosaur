import { expect, test } from "vitest";
import { YEARS } from "../children/years";
import { readAddress, syllabusOf } from "./address";

const stepOf = (address: string) => address.slice(address.indexOf("#") + 1);

test("an address leads back to what it was made from", () => {
  for (const year of YEARS)
    expect(readAddress(stepOf(syllabusOf("a1", "maths", year)))).toEqual({
      childId: "a1",
      subject: "maths",
      year,
      code: null,
      isNext: false,
    });
  // A goal they came from, to go on from there
  expect(readAddress(stepOf(syllabusOf("a1", "maths", 3, "3Nc.02")))).toEqual({
    childId: "a1",
    subject: "maths",
    year: 3,
    code: "3Nc.02",
    isNext: false,
  });
  // The same goal, where it stood in Practise next
  expect(readAddress(stepOf(syllabusOf("a1", "maths", 3, "3Nc.02", true)))).toEqual({
    childId: "a1",
    subject: "maths",
    year: 3,
    code: "3Nc.02",
    isNext: true,
  });
  // Without a year it's the child's own, so a bookmark moves on with them.
  expect(syllabusOf("a1", "maths")).toBe("/syllabus#a1/maths");
  expect(readAddress("a1/maths")).toEqual({
    childId: "a1",
    subject: "maths",
    year: null,
    code: null,
    isNext: false,
  });
});

test.each([
  "",
  "/",
  "a1",
  "a1/maths/0",
  "a1/maths/7",
  "a1/maths/3?x",
  "a1/toString",
  "a1/Maths/03",
])("whatever someone types, only our own subjects and years are asked for: %s", (step) => {
  const { subject, year } = readAddress(step);
  expect([null, "maths"]).toContain(subject);
  expect(year).toBeNull();
});
