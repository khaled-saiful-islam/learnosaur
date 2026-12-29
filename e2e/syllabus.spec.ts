import { expect, test, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause } from "./family";
import {
  expectDarkWordsInTheSky,
  expectNothingCutOff,
  expectWholeWords,
  setTextSize,
} from "./looks";

/** As agreed in docs/plans/phase-3-maths-syllabus.md. The list itself may change at any time. */
type Topic = {
  name: string;
  objectives: { code: string; words: string; practice: "game" | "together" }[];
};
type List = { edition: string; notice: string; areas: { name: string; topics: Topic[] }[] };

/** What the real server gives this parent. */
async function listOf(page: Page, year: number) {
  const reply = await page.request.get(`/api/syllabus/maths?year=${String(year)}`);
  expect(reply.status(), `is the Maths list loaded? Year ${String(year)}`).toBe(200);
  const list = (await reply.json()) as List;
  const topics = list.areas.flatMap((area) => area.topics);
  return { ...list, topics, lines: topics.flatMap(({ objectives }) => objectives) };
}

const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const meadow = (page: Page) => page.getByRole("navigation", { name: /Tap a flower/ });
const topic = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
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
  await openHome(page);
  await page.getByRole("link", { name: "What Aina learns" }).click();
  await expect(title(page, "What Aina learns in Maths")).toBeFocused();
  const third = await listOf(page, 3);
  for (const { name, objectives } of third.topics) {
    const lines = topic(page, name).getByRole("listitem");
    await expect(lines).toHaveText(
      objectives.map(({ words, code, practice }) =>
        practice === "together"
          ? `${words} ${code}Do this one together`
          : `Make a game: ${words} Not practised yet ${code}`,
      ),
    );
  }
  await expect(page.getByText(third.notice)).toBeVisible();
  await expect(page.getByText(third.edition)).toBeVisible();

  await year(page, 5).click();
  await expect(title(page, "What Year 5 learns in Maths")).toBeFocused();
  const fifth = await listOf(page, 5);
  const codes = page.getByRole("region").getByRole("listitem");
  await expect(codes).toHaveCount(fifth.lines.length);
  await expect(page.getByText(fifth.lines[0]?.code ?? "", { exact: true })).toBeVisible();
  await expect(page.getByText(third.lines[0]?.code ?? "", { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(title(page, "What Year 5 learns in Maths")).toBeVisible();
  await expect(codes).toHaveCount(fifth.lines.length);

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
  test(`a flower leads to its topic, and the name never hides a line, with text at ${String(percent)}%`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(await openHome(page));
    const { topics } = await listOf(page, 3);
    await setTextSize(page, percent);
    for (const { name } of topics) {
      await pause(page); // The next flower may be where the last one was.
      await meadow(page)
        .getByRole("button", { name: `${name} ` })
        .click();
      const heading = page.getByRole("heading", { level: 3, name, exact: true });
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport({ ratio: 1 });
      const covered = await topic(page, name).evaluate((part) => {
        const bottom = () => part.querySelector("h3")?.getBoundingClientRect().bottom ?? 0;
        const isHidden = (line: Element) => line.getBoundingClientRect().top < bottom() - 1;
        const lines = [...part.querySelectorAll("li")];
        const afterTheJump = lines.slice(0, 1).filter(isHidden);
        const oneByOne = lines.filter((line) => {
          line.scrollIntoView();
          return isHidden(line);
        });
        return [...afterTheJump, ...oneByOne].map(({ textContent }) => textContent);
      });
      expect(covered, name).toEqual([]);
    }
    await pause(page);
    await page.getByRole("button", { name: "All topics" }).last().click();
    await expect(meadow(page).getByRole("heading")).toBeInViewport({ ratio: 1 });
  });

test("on a phone the topic's name stays in sight while its lines go by", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(await openHome(page));
  const { topics } = await listOf(page, 3);
  const [longest] = topics.toSorted((a, b) => b.objectives.length - a.objectives.length);
  if (!longest) throw new Error("There are no topics");
  const { name } = longest;
  await topic(page, name).getByRole("listitem").last().scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { level: 3, name, exact: true })).toBeInViewport();
});

test("the keyboard is enough", async ({ page }) => {
  await page.goto(await openHome(page));
  const { topics } = await listOf(page, 3);
  await expect(title(page, "What Aina learns in Maths")).toBeFocused();
  await expect(meadow(page)).toBeVisible();
  // First the subjects, if there's more than one, and then the six years.
  const subjects = await page
    .getByRole("navigation", { name: "Subjects" })
    .getByRole("link")
    .count();
  for (let i = 0; i < subjects + 6; i++) await page.keyboard.press("Tab");
  await expect(year(page, 6)).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const first = page.getByRole("heading", { level: 3, name: topics[0]?.name ?? "", exact: true });
  await expect(first).toBeFocused();
  await page.keyboard.press("Tab");
  // Each line that a game can practise leads to one.
  await expect(page.getByRole("link", { name: /^Make a game:/ }).first()).toBeFocused();
});

test("nothing is cut off in any year, also with large text", async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await openHome(page));
  for (const number of [1, 2, 3, 4, 5, 6]) {
    await setTextSize(page, 100);
    await year(page, number).click();
    const { lines } = await listOf(page, number);
    await expect(page.getByRole("region").getByRole("listitem")).toHaveCount(lines.length);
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
  await expect(meadow(page)).toBeVisible();
  await context.setOffline(true);
  await year(page, 4).click();
  await expect(page.getByRole("alert")).toContainText("We can't reach Learnosaur.");
  await context.setOffline(false);
  await expect(title(page, "What Year 4 learns in Maths")).toBeVisible();
  await expect(meadow(page)).toBeVisible();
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
  await expect(meadow(page)).toHaveCount(0);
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
  await expect(topic(page, "Misunderstandings").getByRole("listitem")).toHaveCount(12);
  await year(page, 5).click();
  await subject(page, "Maths").click();
  await expect(title(page, "What Year 5 learns in Maths")).toBeFocused();
  await subject(page, "English").click();
  await year(page, 3).click();
  await page
    .getByRole("link", { name: /^Make a game:/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: /^Make an English game for Aina/ })).toBeVisible();
  await expect(page.getByText("1 of 3 picked.")).toBeVisible();
  // Back leads to the goal they came from, in the same subject.
  await page.goBack();
  await expect(title(page, "What Aina learns in English")).toBeVisible();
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
  await expect(meadow(page)).toBeVisible();
  for (const percent of [200, 100]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page, [360, 390, 768, 1024, 1440, 2560]);
  }
  // A long word in a goal may get a hyphen. A name may not: it was "Understandin" and "g".
  await expectWholeWords(page, [360, 375, 390, 768, 1024, 1440, 2560], "h1, h2, h3, nav");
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
  await expect(meadow(page)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Subjects" })).toHaveCount(0);
  await page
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
  await page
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
  await expect(meadow(page)).toBeVisible();
});
