import { renderHook } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import type { FamilyChild } from "../children/useChildren";
import { startAbout, useDraft } from "./draft";

const AINA: FamilyChild = {
  ...{ id: "a1", nickname: "Aina", avatar: "trike", year: 3, curriculum: "cambridge-primary" },
};
const FAMILY = [AINA];
const look = () => renderHook(() => useDraft(AINA, FAMILY)).result.current;

beforeEach(() => {
  sessionStorage.clear();
});

test("the same words from the Games bank twice don't come back as their own words", () => {
  const about = { words: "unicorn", subject: null, level: null };
  startAbout(about, AINA, FAMILY);
  startAbout(about, AINA, FAMILY);
  expect(look()).toMatchObject({ draft: { prompt: "unicorn" }, before: null });
});

test("other words from the Games bank leave the first ones to come back to", () => {
  startAbout({ words: "unicorn", subject: null, level: null }, AINA, FAMILY);
  startAbout({ words: "dragon", subject: "english", level: "easy" }, AINA, FAMILY);
  expect(look()).toMatchObject({
    draft: { prompt: "dragon", subject: "english", level: "easy" },
    before: "unicorn",
  });
});
