import { expect, test } from "vitest";
import type { FamilyChild } from "../children/useChildren";
import {
  areGoalsOurs,
  isOurs,
  isSent,
  newDraft,
  NOTHING_BEFORE,
  NOTHING_SENT,
  withMissed,
  withOther,
  withOurs,
  withOwnBack,
  withOwnKept,
  withReady,
  withSubject,
  type Sent,
  type Work,
} from "./work";

/** The steps by themselves. `ownWords.test.tsx` and others take them on the page. */

const AINA: FamilyChild = {
  ...{ id: "a1", nickname: "Aina", avatar: "trike", year: 3, curriculum: "cambridge-primary" },
};
const empty = (): Work => ({ draft: newDraft(AINA), ...NOTHING_BEFORE, ...NOTHING_SENT });
const wrote = (work: Work, prompt: string): Work => ({
  ...work,
  draft: { ...work.draft, prompt },
});
const idea = (prompt: string, goal = "3Nc.01") => ({ prompt, goals: [goal] });
const sentAs = (work: Work): Work => {
  const sent: Sent = {
    ...{ id: work.draft.id, childId: AINA.id, hasArrived: true, isTold: false },
    words: work.draft.prompt,
  };
  return { ...work, sent };
};
const texts = (work: Work) => [work.draft.prompt, work.before, ...(work.older ?? [])];

test("our idea takes the place of their words, and they can have those back", () => {
  const theirs = wrote(empty(), "Sharks who count");
  const ours = withOurs(theirs, idea("Eggs in a row"));
  expect(isOurs(ours)).toBe(true);
  expect(areGoalsOurs(ours)).toBe(true);
  expect(ours.before).toBe("Sharks who count");

  const back = withOwnBack(ours);
  expect(back.draft).toMatchObject({ prompt: "Sharks who count", goals: [] });
  expect(isOurs(back)).toBe(false);
});

test("goals they picked themselves stay when their words come back", () => {
  const picked = { ...empty(), draft: { ...newDraft(AINA), goals: ["3Nc.02"], prompt: "Sharks" } };
  const back = withOwnBack(withOurs(picked, { prompt: "Eggs", goals: ["3Nc.02"] }));
  expect(back.draft.goals).toEqual(["3Nc.02"]);
});

test("one step back finds the idea before, and one more goes forward again", () => {
  const first = withOurs(empty(), idea("Eggs in a row"));
  const second = withOurs(first, idea("A leaky boat", "3Nc.03"));
  const back = withOther(second);
  expect(back.draft).toMatchObject({ prompt: "Eggs in a row", goals: ["3Nc.01"] });
  expect(back.other?.isNewer).toBe(true);
  expect(withOther(back).draft).toMatchObject({ prompt: "A leaky boat", goals: ["3Nc.03"] });
});

test("every step makes another game, so it has another ID", () => {
  const start = wrote(empty(), "Sharks");
  const ours = withOurs(start, idea("Eggs"));
  const steps = [start, ours, withOwnBack(ours), withSubject(start, "english")];
  expect(new Set(steps.map(({ draft }) => draft.id)).size).toBe(4);
});

test("no step changes the work it began with", () => {
  const start = wrote(empty(), "Sharks");
  const copy = structuredClone(start);
  withOwnBack(withOther(withOurs(start, idea("Eggs"))));
  withSubject(start, "english");
  withMissed(sentAs(start), start.draft.id);
  expect(start).toEqual(copy);
});

test("the words of a game that's being made aren't lost if it doesn't work", () => {
  const sent = sentAs(wrote(empty(), "Sharks who count"));
  expect(isSent(sent)).toBe(true);
  // Meanwhile they've gone on to the next one.
  const next = wrote({ ...sent, draft: newDraft(AINA) }, "Whales");
  const missed = withMissed(next, sent.draft.id);
  expect(texts(missed)).toEqual(["Whales", "Sharks who count"]);
  expect(missed.sent?.isTold).toBe(true);
  // They know already, so it's not said twice.
  expect(withMissed(missed, sent.draft.id)).toBe(missed);
});

test("nothing they wrote is in there twice, and the newest comes first", () => {
  const work = { ...wrote(empty(), "Whales"), before: "Sharks", older: ["Whales", "Crabs"] };
  expect(withOwnKept(work)).toEqual({ before: "Whales", older: ["Sharks", "Crabs"] });
});

test("another subject takes our words away and keeps theirs", () => {
  const ours = withOurs(wrote(empty(), "Sharks"), idea("Eggs"));
  expect(withSubject(ours, "english").draft).toMatchObject({
    ...{ subject: "english", prompt: "Sharks", goals: [] },
  });
  const theirs = wrote(empty(), "Whales");
  expect(withSubject(theirs, "english").draft.prompt).toBe("Whales");
  expect(withSubject(theirs, "maths")).toBe(theirs);
});

test("a game being ready takes its own words away, and leaves those that nothing was made from", () => {
  const next = wrote(
    { ...empty(), before: "Sharks who count", older: ["Whales", "Crabs"] },
    "Eggs",
  );
  const sent = sentAs(next);
  const ready = withReady(sent, sent.draft.id, AINA);
  expect(ready.sent).toBeNull();
  expect(texts(ready)).toEqual(["", "Sharks who count", "Whales", "Crabs"]);
  expect(ready.draft.id).not.toBe(sent.draft.id);
  // One that didn't work the first time, and then did
  const again = sentAs(wrote({ ...empty(), before: "Whales", older: ["Eggs"] }, "Eggs"));
  expect(texts(withReady(again, again.draft.id, AINA))).toEqual(["", "Whales"]);
});

test("a game being ready changes nothing of the next one they're writing", () => {
  const sent = sentAs(wrote(empty(), "Eggs"));
  const next = wrote({ ...sent, draft: newDraft(AINA), before: "Crabs" }, "Whales");
  expect(withReady(next, sent.draft.id, AINA)).toEqual({ ...next, sent: null });
});

test("words of a game that's being made don't come back once it's ready, wherever they are", () => {
  const sent = sentAs({ ...wrote(empty(), "Eggs"), before: "Whales" });
  // They read why another game failed, with these words in the box, and put something else there.
  for (const moved of [withOwnBack(sent), withOurs(sent, idea("A leaky boat"))]) {
    const ready = withReady(moved, sent.draft.id, AINA);
    expect(texts(ready)).not.toContain("Eggs");
    expect(texts(ready)).toContain("Whales");
    expect(ready.draft).toBe(moved.draft);
    // If it fails, they do.
    expect(texts(withMissed(moved, sent.draft.id))).toContain("Eggs");
  }
  // Nor if it was asked for before the last one.
  const next = { ...empty(), older: ["Eggs", "Crabs"], before: "Whales" };
  const [earlier] = [sent.sent].filter((it) => it !== null);
  const ready = withReady({ ...next, earlier: earlier ? [earlier] : [] }, sent.draft.id, AINA);
  expect(texts(ready)).toEqual(["", "Whales", "Crabs"]);
  expect(ready.earlier).toEqual([]);
});
