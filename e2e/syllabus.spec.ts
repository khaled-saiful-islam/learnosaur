import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause } from "./family";
import {
  expectDarkWordsInTheSky,
  expectNothingCutOff,
  expectWholeWords,
  setTextSize,
} from "./looks";
import { listOf, NEXT, openTopic, show, topicButton, topicList } from "./topics";

const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const year = (page: Page, number: number) =>
  page.getByRole("navigation", { name: "Years" }).getByRole("link", {
    name: `Year ${String(number)}`,
  });

/** A parent with Aina in Year 3 and Danish in Year 5, on their home. */
async function openHome(page: Page) {
  await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA, DANISH]);
  await page.goto("/parent");
  return `/syllabus#${aina}/maths`;
}

test("a parent reads what their child learns this year, looks at another, and goes back", async ({
  page,
}) => {
  test.setTimeout(60_000); // They open every topic of three lists.
  await openHome(page);
  await page.getByRole("link", { name: "What Aina learns" }).click();
  await expect(title(page, "What Aina learns in Maths")).toBeFocused();
  const third = await listOf(page, 3);
  for (const { name, objectives } of third.topics) {
    const topic = await show(page, name);
    // What they do together comes last, and says so once.
    const forGames = objectives.filter(({ practice }) => practice === "game");
    const together = objectives.filter(({ practice }) => practice === "together");
    await expect(topic.getByRole("listitem")).toHaveText([
      ...forGames.map(({ words, code }) => `${words} ${code} Not practised yet Make a game`),
      ...together.map(({ words, code }) => `${words} ${code}`),
    ]);
    await expect(topic.getByRole("heading", { name: "Do these together" })).toHaveCount(
      together.length > 0 ? 1 : 0,
    );
  }
  await expect(page.getByText(third.notice)).toBeVisible();
  await expect(page.getByText(third.edition)).toBeVisible();

  await year(page, 5).click();
  await expect(title(page, "What Year 5 learns in Maths")).toBeFocused();
  const fifth = await listOf(page, 5);
  const expectTheFifth = async () => {
    await expect(topicList(page).getByRole("button")).toHaveCount(fifth.topics.length);
    for (const { name, objectives } of fifth.topics) {
      const topic = await show(page, name);
      await expect(topic.getByRole("listitem")).toHaveCount(objectives.length);
      for (const { code } of objectives) await expect(topic.getByText(code)).toBeVisible();
    }
    await expect(page.getByRole("link", { name: /^Make a game/ })).toHaveCount(0);
  };
  await expectTheFifth();
  await expect(page.getByText(third.goals[0]?.code ?? "", { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(title(page, "What Year 5 learns in Maths")).toBeVisible();
  await expectTheFifth();

  await page.goBack();
  await expect(page.getByRole("heading", { name: "What will they play next?" })).toBeVisible();
});

test("each child opens their own year", async ({ page }) => {
  await openHome(page);
  await page.getByRole("button", { name: /^Danish/ }).click();
  await page.getByRole("link", { name: "What Danish learns" }).click();
  await expect(title(page, "What Danish learns in Maths")).toBeVisible();
  await expect(year(page, 5)).toHaveAttribute("aria-current", "page");

  // Every way back leads to Danish's nest, not to the first one.
  const danish = page.getByRole("heading", { level: 2, name: "Danish" });
  await page.goBack();
  await expect(danish).toBeVisible();
  await page.reload();
  await expect(danish).toBeVisible();
  await page.getByRole("link", { name: "What Danish learns" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Back to nests" }).click();
  await expect(danish).toBeVisible();
});

for (const percent of [100, 200])
  test(`a tap opens a topic, and its name never hides a line, with text at ${String(percent)}%`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(await openHome(page));
    const { topics } = await listOf(page, 3);
    await expect(topicList(page)).toBeVisible();
    await setTextSize(page, percent);
    for (const { name } of topics) {
      await pause(page); // The next topic may be where the last one was.
      const button = topicButton(page, name);
      await button.scrollIntoViewIfNeeded();
      const before = await button.boundingBox();
      await button.click();
      const topic = page.getByRole("region", { name, exact: true });
      const heading = topic.getByRole("heading", { name, exact: true });
      const isBeside = (await button.getAttribute("aria-expanded")) === null;
      if (isBeside) {
        // Whoever tapped it goes on from its name.
        await expect(heading).toBeFocused();
        await expect(heading).toBeInViewport({ ratio: 1 });
      } else {
        // It opened in its place: the name went up at most a little, to show what's below it.
        await expect(button).toBeFocused();
        await expect(button).toBeInViewport({ ratio: 0.98 });
        const after = await button.boundingBox();
        expect(after?.y, name).toBeLessThanOrEqual((before?.y ?? 0) + 1);
      }
      const lines = topic.getByRole("listitem");
      await expect(lines.first()).toBeInViewport();
      const covered = await topic.evaluate((part) => {
        const name = document.querySelector("[aria-expanded=true]")?.closest("h3");
        const bottom = () => name?.getBoundingClientRect().bottom ?? 0;
        const isHidden = (line: Element) => line.getBoundingClientRect().top < bottom() - 1;
        const all = [...part.querySelectorAll("li")];
        const afterTheTap = all.slice(0, 1).filter(isHidden);
        const oneByOne = all.filter((line) => {
          line.scrollIntoView();
          return isHidden(line);
        });
        return [...afterTheTap, ...oneByOne].map(({ textContent }) => textContent);
      });
      expect(covered, name).toEqual([]);
    }
  });

test("on a phone one topic is open at a time, and its name stays in sight while its lines go by", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(await openHome(page));
  const { longest, topics } = await listOf(page, 3);
  // Practise next is there too, and open, so a parent sees what to do.
  await expect(topicList(page).getByRole("button")).toHaveCount(topics.length + 1);
  await expect(openTopic(page)).toHaveAccessibleName(new RegExp(NEXT));
  const topic = await show(page, longest.name);
  await topic.getByRole("listitem").last().scrollIntoViewIfNeeded();
  const name = topicButton(page, longest.name);
  await expect(name).toBeInViewport({ ratio: 0.98 });
  await pause(page);
  await name.click();
  await expect(openTopic(page)).toHaveCount(0);
  await expect(name).toBeInViewport({ ratio: 1 });
});

test("on a computer the topics are on the first screen, and stay in sight", async ({ page }) => {
  const address = await openHome(page);
  const { longest, topics } = await listOf(page, 3);
  for (const [width, height, onFirst, goals] of [
    [1440, 900, topics.slice(0, -1), 3], // Only the last one of ten is a little below it.
    [2560, 1267, topics, 6],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/parent");
    await page.goto(address);
    // What to practise next is open already, with a button for each goal.
    await expect(openTopic(page).getByRole("heading", { level: 2 })).toHaveText(NEXT);
    await expect(openTopic(page).getByRole("link")).toHaveCount(6);
    for (const make of (await openTopic(page).getByRole("link").all()).slice(0, goals))
      await expect(make).toBeInViewport({ ratio: 1 });
    for (const { name } of onFirst)
      await expect(topicButton(page, name)).toBeInViewport({ ratio: 1 });
    const topic = await show(page, longest.name);
    await topic.getByRole("listitem").last().scrollIntoViewIfNeeded();
    await expect(topicButton(page, longest.name)).toBeInViewport({ ratio: 1 });
  }
});

/** Turn the wheel with the mouse at this place, from the top of the page to its end. */
async function wheelThrough(page: Page, x: number, y: number) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await page.mouse.move(x, y);
  const seen = new Set<string>();
  const look = () =>
    page.evaluate(() => {
      const isSeen = (part: Element) => {
        const { left, top, right, bottom } = part.getBoundingClientRect();
        const x = (left + right) / 2;
        const isThere = (y: number) => part.contains(document.elementFromPoint(x, y));
        return top >= 0 && bottom <= window.innerHeight && isThere(top + 2) && isThere(bottom - 2);
      };
      const topics = document.querySelectorAll("[aria-label=Topics] button");
      const goals = document.querySelectorAll("[role=region] li, section[aria-labelledby] li");
      return {
        y: window.scrollY,
        parts: [...topics, ...goals].filter(isSeen).map(({ textContent }) => textContent),
      };
    });
  for (let last = -1; ;) {
    const { y, parts } = await look();
    parts.forEach((part) => seen.add(part));
    if (y === last) return { seen: [...seen], end: y };
    last = y;
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(150); // The wheel has no answer to wait for.
  }
}

test("on a computer the wheel moves the page from anywhere, and passes every topic and goal", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const maths = await openHome(page);
  const english = maths.replace("maths", "english");
  for (const [width, height] of [
    [1024, 768],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const [subject, address] of [
      ["maths", maths],
      ["english", english],
    ] as const) {
      const { topics, longest } = await listOf(page, 3, subject);
      const shortest = topics.toSorted((a, b) => a.objectives.length - b.objectives.length)[0];
      await page.goto("/parent");
      await page.goto(address);
      for (const { name, objectives } of [shortest ?? longest, longest]) {
        const where = `${name}, ${String(width)} px`;
        await show(page, name);
        for (const x of [width * 0.15, width * 0.6]) {
          const { seen, end } = await wheelThrough(page, x, height * 0.6);
          expect(end, where).toBeGreaterThan(0);
          const isMissing = (words: string) => !seen.some((part) => part.includes(words));
          expect(topics.map((topic) => topic.name).filter(isMissing), where).toEqual([]);
          expect(objectives.map((goal) => goal.words).filter(isMissing), where).toEqual([]);
        }
        // Even next to the last topic, what's open is in sight if it fits.
        if (objectives.length > 2) continue;
        await topicButton(page, topics.at(-1)?.name ?? "").scrollIntoViewIfNeeded();
        await expect(openTopic(page).getByRole("heading", { level: 2 })).toBeInViewport({
          ratio: 1,
        });
      }
    }
  }
});

test("on a computer the paper goes on below the last goal of every topic", async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const maths = await openHome(page);
  for (const [subject, number] of [
    ["maths", 5],
    ["english", 3],
  ] as const) {
    await page.goto(`${maths.replace("maths", subject)}/${String(number)}`);
    for (const { name } of (await listOf(page, number, subject)).topics) {
      await page.setViewportSize({ width: 1440, height: 900 });
      const topic = await show(page, name);
      for (const width of [1024, 1440, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        const left = await topic.evaluate((sheet) => {
          const last = [...sheet.querySelectorAll("li")].at(-1);
          return sheet.getBoundingClientRect().bottom - (last?.getBoundingClientRect().bottom ?? 0);
        });
        expect.soft(left, `${name}, ${String(width)} px`).toBeGreaterThanOrEqual(20);
      }
    }
  }
});

test("the keyboard is enough", async ({ page }) => {
  await page.goto(await openHome(page));
  const { topics } = await listOf(page, 3);
  await expect(title(page, "What Aina learns in Maths")).toBeFocused();
  await expect(topicList(page)).toBeVisible();
  // First the subjects, if there's more than one, and then the six years.
  const subjects = await page
    .getByRole("navigation", { name: "Subjects" })
    .getByRole("link")
    .count();
  for (let i = 0; i < subjects + 6; i++) await page.keyboard.press("Tab");
  await expect(year(page, 6)).toBeFocused();
  await page.keyboard.press("Tab");
  const next = topicButton(page, NEXT);
  await expect(next).toBeFocused();
  // The line around it stays inside its row, so it never runs through the words of another one.
  const isInside = () =>
    page.evaluate(() => {
      const { outlineOffset, outlineWidth } = getComputedStyle(
        document.activeElement ?? document.body,
      );
      return (
        parseFloat(outlineWidth) >= 3 && parseFloat(outlineOffset) + parseFloat(outlineWidth) <= 0
      );
    });
  expect(await isInside()).toBe(true);
  // On a phone it's open in its place, so its goals come next. The next topic is after those.
  const isInPlace = (await next.getAttribute("aria-expanded")) !== null;
  const goals = isInPlace ? await openTopic(page).getByRole("link").count() : 0;
  for (let i = 0; i < goals + 1; i++) await page.keyboard.press("Tab");
  const name = topics[0]?.name ?? "";
  await expect(topicButton(page, name)).toBeFocused();
  expect(await isInside()).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  await page.keyboard.press("Tab");
  // Each line that a game can practise leads to one.
  await expect(page.getByRole("link", { name: /^Make a game:/ }).first()).toBeFocused();
});

for (const number of [1, 2, 3, 4, 5, 6])
  test(`nothing is cut off in any topic of Year ${String(number)}, also with large text`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(await openHome(page));
    await year(page, number).click();
    const { topics } = await listOf(page, number);
    // Only in Aina's own year can a game be made, so only there is Practise next.
    const next = number === AINA.year ? 1 : 0;
    await expect(topicList(page).getByRole("button")).toHaveCount(topics.length + next);
    await expect(topicButton(page, NEXT)).toHaveCount(next);
    for (const { name, objectives } of topics) {
      await setTextSize(page, 100);
      const topic = await show(page, name);
      await expect(topic.getByRole("listitem")).toHaveCount(objectives.length);
      for (const percent of [100, 200]) {
        await setTextSize(page, percent);
        await expectNothingCutOff(page);
      }
    }
    await setTextSize(page, 100);
    await expectDarkWordsInTheSky(page);
  });

test("without internet it says so, and the list comes when the internet does", async ({
  page,
  context,
}) => {
  await page.goto(await openHome(page));
  await expect(topicList(page)).toBeVisible();
  await context.setOffline(true);
  await year(page, 4).click();
  await expect(page.getByRole("alert")).toContainText("We can't reach Learnosaur.");
  await context.setOffline(false);
  await expect(title(page, "What Year 4 learns in Maths")).toBeVisible();
  await expect(topicList(page)).toBeVisible();
});

test("a child on the family's device gets the password page, and the server refuses too", async ({
  page,
}) => {
  const address = await openHome(page);
  await page.getByRole("button", { name: "Children's area" }).click();
  await enterAs(page, AINA);
  await expect(page.getByRole("heading", { name: "Hi Aina!" })).toBeVisible();
  await expect(page).toHaveURL(/\/play$/); // The PIN's own step closes just after.
  await page.goto(address);
  await expect(page.getByLabel("Your password")).toBeVisible();
  await expect(topicList(page)).toHaveCount(0);
  const reply = await page.request.get("/api/syllabus/maths?year=3");
  expect([401, 403]).toContain(reply.status());
});

/** A second subject with long names, always the same, whatever the real list has. */
const NAMES = ["Understanding stories", "Misunderstandings", "Letters, sounds and long words"];
const english = (year: number) => ({
  curriculum: "Made-up Primary",
  edition: "Version 9.9",
  notice: "A made-up list.",
  subject: "english",
  year,
  areas: [
    {
      name: "Speaking and listening",
      topics: NAMES.map((name, i) => ({
        name,
        objectives: Array.from({ length: 12 }, (_, line) => ({
          code: `${String(year)}E${String(i)}.${String(line + 10)}`,
          words: "Tell a friend how extraordinarily uncomfortable a misunderstanding was, twice",
          practice: line % 3 ? "game" : "together",
        })),
      })),
    },
  ],
});
const KINDS = ["sort", "match", "order", "spot", "quick"];
const offer = (page: Page, ...subjects: string[]) => {
  const kinds = Object.fromEntries(subjects.map((name) => [name, KINDS]));
  return page.route("**/api/syllabus", (route) => route.fulfill({ json: { subjects, kinds } }));
};
async function offerEnglish(page: Page) {
  await offer(page, "maths", "english");
  await page.route("**/api/syllabus/english?*", (route) => {
    const number = Number(new URL(route.request().url()).searchParams.get("year"));
    return route.fulfill({ json: english(number) });
  });
}
const subject = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Subjects" }).getByRole("link", { name });

test("with a second subject, a parent looks at both and makes a game from a goal", async ({
  page,
}) => {
  await offerEnglish(page);
  await openHome(page);
  await page.getByRole("link", { name: "What Aina learns" }).click();
  await subject(page, "English").click();
  await expect(title(page, "What Aina learns in English")).toBeFocused();
  await expect((await show(page, "Misunderstandings")).getByRole("listitem")).toHaveCount(12);
  await year(page, 5).click();
  await subject(page, "Maths").click();
  await expect(title(page, "What Year 5 learns in Maths")).toBeFocused();
  await subject(page, "English").click();
  await year(page, 3).click();
  await expect(title(page, "What Aina learns in English")).toBeFocused();
  const goal = (await show(page, "Misunderstandings"))
    .getByRole("link", { name: /^Make a game:/ })
    .first();
  await goal.click();
  await expect(page.getByRole("heading", { name: /^Make an English game for Aina/ })).toBeVisible();
  await expect(page.getByText("1 of 3 picked.")).toBeVisible();
  // Back leads to the goal they came from, in the same subject.
  await page.goBack();
  await expect(title(page, "What Aina learns in English")).toBeVisible();
  await expect(goal).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "What will they play next?" })).toBeVisible();
});

test("with a second subject, the map fits every screen and keeps long names whole", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await offerEnglish(page);
  await page.goto(await openHome(page));
  await subject(page, "English").click();
  await expect(topicList(page)).toBeVisible();
  for (const name of NAMES) {
    await show(page, name);
    for (const percent of [200, 100]) {
      await setTextSize(page, percent);
      await expectNothingCutOff(page, [360, 390, 768, 1024, 1440, 2560]);
    }
    // A long word in a goal may get a hyphen. A name may not: it was "Understandin" and "g".
    await expectWholeWords(page, [360, 375, 390, 768, 1024, 1440, 2560], "h1, h2, h3, nav");
  }
  await expectDarkWordsInTheSky(page);
});

test("only what someone looks at is asked for, so nothing comes back as missing", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("response", (reply) => {
    const { pathname, search } = new URL(reply.url());
    if (pathname.startsWith("/api/syllabus"))
      asked.push(`${String(reply.status())} ${pathname}${search}`);
  });
  await offer(page, "maths");
  await openHome(page);
  await page.getByRole("link", { name: "What Aina learns" }).click();
  await expect(topicList(page)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Subjects" })).toHaveCount(0);
  await (
    await show(page)
  )
    .getByRole("link", { name: /^Make a game:/ })
    .first()
    .click();
  await expect(page.getByText("1 of 3 picked.")).toBeVisible();
  await page.waitForLoadState("networkidle");
  // In development the page may ask twice.
  expect([...new Set(asked)].toSorted()).toEqual([
    "200 /api/syllabus",
    "200 /api/syllabus/maths?year=3",
  ]);
});

test("a subject that's taken away meanwhile: both pages say so, and lead to another", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await offerEnglish(page);
  await page.goto(await openHome(page));
  await subject(page, "English").click();
  await (
    await show(page, NAMES[0])
  )
    .getByRole("link", { name: /^Make a game:/ })
    .first()
    .click();
  await expect(page.getByText("1 of 3 picked.")).toBeVisible();
  const words = page.getByLabel("What should it be about?");
  await words.fill("Eggs for tea");

  // From now on the server says about English what it says about any list that isn't there.
  await page.unrouteAll();
  await offer(page, "maths");
  await page.route("**/api/syllabus/english?*", async (route) => {
    const url = route.request().url().replace("/english?", "/humanities?");
    await route.fulfill({ response: await route.fetch({ url }) });
  });
  const lookAgain = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await lookAgain();
  await expect(page.getByText(/^We can't make English games right now/)).toBeVisible();
  for (const percent of [200, 100]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
  }
  const sentence = page.getByRole("heading", { level: 1 });
  await sentence.getByRole("button", { name: "English" }).click();
  await page.getByRole("group", { name: "Subject" }).getByRole("button", { name: "Maths" }).click();
  await expect(sentence).toContainText("Make a Maths");
  await expect(page.getByText(/^We can't make/)).toHaveCount(0);
  await expect(words).toHaveValue("Eggs for tea");

  // Back leads to the map of English, and that isn't there any more either.
  await page.goBack();
  await expect(page.getByText("The list for this subject isn't ready yet.")).toBeVisible();
  await expectNothingCutOff(page);
  await subject(page, "Maths").click();
  await expect(title(page, "What Aina learns in Maths")).toBeFocused();
  await expect(topicList(page)).toBeVisible();
});
