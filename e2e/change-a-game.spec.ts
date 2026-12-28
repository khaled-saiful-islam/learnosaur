import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { addChildren, AINA, DANISH, enterAs, newParent, pause, typeIn } from "./family";
import { gameCalled, giveSamples, playThrough, share, type Game } from "./games";
import { expectDarkWordsInTheSky, expectNothingCutOff, SCREENS, setTextSize } from "./looks";

/**
 * A parent changes a question (SHARE-4). The server checks it with its stand-in for the AI: that
 * works out the sums, and what it can't read is right unless it says "wrong".
 */
const CHANGE = "**/api/games/*/items/*";

const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const box = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const list = (page: Page) => page.getByRole("list", { name: "Questions and answers" });
const line = (page: Page, ask: string) =>
  list(page).getByRole("listitem").filter({ hasText: ask }).first();
const alert = (page: Page) => page.getByRole("alert");
const choice = (page: Page) =>
  page.getByRole("group", { name: "Someone else changed this question too" });

type Family = { parent: { email: string; password: string }; aina: string; games: Game[] };

async function newFamily(page: Page): Promise<Family> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const parent = await newParent(page);
  const [aina = ""] = await addChildren(page, [AINA, DANISH]);
  return { parent, aina, games: await giveSamples(page) };
}

/** The first question of this game, ready to change */
async function openFirst(page: Page, { id }: Game) {
  await page.goto(`/game#${id}`);
  await list(page).getByRole("link", { name: "Change it" }).first().click();
  await expect(title(page, "Change this question")).toBeVisible();
}

/** What the server has now */
const savedNow = async (page: Page, { id }: Game) =>
  JSON.stringify(((await (await page.request.get(`/api/games/${id}`)).json()) as Game).content);

/** The same parent on another device, or the other parent: they share one account. */
async function otherDevice(context: BrowserContext, { parent }: Family) {
  const page = await context.newPage();
  await page.goto("/sign-in");
  await typeIn(page.getByLabel("Your email"), parent.email);
  await typeIn(page.getByLabel("Your password"), parent.password);
  await press(page, "Sign in");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  return page;
}

type Case = { game: string; change: (page: Page) => Promise<void>; then: string; answer: string };
const CASES: Case[] = [
  {
    game: "Meadow sprint",
    change: async (page) => {
      await typeIn(box(page, "The question"), "7 + 9");
      await page.getByRole("radio", { name: "Right answer: 16" }).check();
    },
    then: "7 + 9",
    answer: "Answer: 16",
  },
  {
    game: "Times table twins",
    change: async (page) => {
      await typeIn(box(page, "Top half"), "9 × 11");
      await typeIn(box(page, "Bottom half"), "99");
    },
    then: "9 × 11",
    answer: "Answer: 99",
  },
  {
    game: "Rounding nests",
    change: async (page) => {
      await typeIn(box(page, "On the egg"), "38");
      await page.getByRole("radio", { name: "40" }).check();
    },
    then: "38",
    answer: "Answer: 40",
  },
  {
    game: "Number line-up",
    change: async (page) => {
      await typeIn(box(page, "The question"), "Biggest first");
      await typeIn(box(page, "Plate 1"), "905");
      await typeIn(box(page, "Plate 4"), "178");
      await press(page, "Swap 312 and 540");
    },
    then: "Biggest first",
    answer: "905",
  },
  {
    game: "Find the slip",
    change: async (page) => {
      await typeIn(box(page, "Line 2"), "4 + 5 = 9");
      await typeIn(box(page, "Line 3"), "50 + 9 = 95");
      await page.getByRole("radio", { name: "The mistake: 50 + 9 = 95" }).check();
      await typeIn(box(page, "It should say"), "50 + 9 = 59");
    },
    then: "34 + 25",
    answer: "50 + 9 = 59",
  },
];

for (const { game, change, then, answer } of CASES)
  test(`a question of ${game} can be changed, and it's there after a reload`, async ({ page }) => {
    const { games } = await newFamily(page);
    await openFirst(page, gameCalled(games, game));
    await change(page);
    await typeIn(box(page, "Why is it right?"), "Because we worked it out.");
    await press(page, "Save");
    await expect(title(page, game)).toBeVisible();
    await expect(line(page, "Because we worked it out.").getByRole("status")).toHaveText("Saved.");
    await page.reload();
    await expect(line(page, "Because we worked it out.")).toContainText(then);
    await expect(line(page, "Because we worked it out.")).toContainText(answer);
    await expect(page.getByText("Saved.")).toHaveCount(0);
  });

test("a wrong answer and two questions that are the same aren't saved", async ({ page }) => {
  const { games } = await newFamily(page);
  const nests = gameCalled(games, "Rounding nests");
  const before = await savedNow(page, nests);
  await openFirst(page, nests);
  await typeIn(box(page, "On the egg"), "38");
  await press(page, "Save");
  await expect(alert(page)).toContainText("That answer isn't right. Look at it once more.");
  await expect(box(page, "On the egg")).toHaveValue("38");
  await expectNothingCutOff(page);

  await typeIn(box(page, "On the egg"), "28"); // The second question has this one.
  await expect(alert(page)).toHaveCount(0);
  await pause(page);
  await press(page, "Save");
  await expect(alert(page)).toContainText("are the same.");
  await expect(box(page, "On the egg")).toHaveValue("28");
  expect(await savedNow(page, nests)).toBe(before);

  await typeIn(box(page, "On the egg"), "33");
  await pause(page);
  await press(page, "Save");
  await expect(line(page, "33").getByRole("status")).toHaveText("Saved.");
});

test("two parents change the same question, and nobody's words are lost", async ({
  page,
  browser,
}) => {
  const family = await newFamily(page);
  const sprint = gameCalled(family.games, "Meadow sprint");
  const elsewhere = await browser.newContext({ reducedMotion: "reduce" });
  const other = await otherDevice(elsewhere, family);
  await openFirst(page, sprint);
  await openFirst(other, sprint);
  const mine = "Ten and five more.";
  await typeIn(box(page, "Why is it right?"), mine);

  await typeIn(box(other, "Why is it right?"), "Double 8, take 1 away.");
  await press(other, "Save");
  await expect(title(other, "Meadow sprint")).toBeVisible();

  await press(page, "Save");
  await expect(choice(page)).toContainText("Double 8, take 1 away.");
  await expect(box(page, "Why is it right?")).toHaveValue(mine);
  expect(await savedNow(page, sprint)).toContain("Double 8, take 1 away.");
  for (const percent of [100, 200]) {
    await setTextSize(page, percent);
    await expectNothingCutOff(page);
  }
  await setTextSize(page, 100);
  await press(page, "Keep mine");
  await expect(choice(page)).toHaveCount(0);
  await pause(page);
  await press(page, "Save");
  await expect(line(page, mine).getByRole("status")).toHaveText("Saved.");

  // Now it's the other one who missed something, and they like it.
  await openFirst(other, sprint);
  await typeIn(box(other, "Why is it right?"), "Count on.");
  await openFirst(page, sprint);
  await typeIn(box(page, "Answer 1"), "13");
  await press(page, "Save");
  await expect(title(page, "Meadow sprint")).toBeVisible();
  await press(other, "Save");
  await expect(choice(other)).toContainText("13");
  await press(other, "Use theirs");
  await expect(box(other, "Answer 1")).toHaveValue("13");
  await expect(box(other, "Why is it right?")).toHaveValue(mine);
  await elsewhere.close();
});

test("a connection that breaks halfway loses no words, and saves once", async ({ page }) => {
  const { games } = await newFamily(page);
  const sprint = gameCalled(games, "Meadow sprint");
  await openFirst(page, sprint);
  await typeIn(box(page, "Why is it right?"), "Ten and five more.");
  // It never got there.
  await page.route(CHANGE, (route) => route.abort());
  await press(page, "Save");
  await expect(alert(page)).toContainText("The connection broke while we were checking");
  await expect(box(page, "Why is it right?")).toHaveValue("Ten and five more.");
  await expectNothingCutOff(page);
  await page.reload();
  await expect(box(page, "Why is it right?")).toHaveValue("Ten and five more.");

  // It's saved, and the answer never arrives.
  await page.unroute(CHANGE);
  await page.route(CHANGE, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await press(page, "Save");
  await expect(line(page, "Ten and five more.").getByRole("status")).toHaveText("Saved.");
});

test("Back during a check: it goes on, and the game's page says how it ended", async ({ page }) => {
  const { games } = await newFamily(page);
  await openFirst(page, gameCalled(games, "Meadow sprint"));
  let goOn = () => {};
  const wait = new Promise<void>((resolve) => (goOn = resolve));
  await page.route(CHANGE, async (route) => {
    await wait;
    await route.continue();
  });
  await typeIn(box(page, "Why is it right?"), "Ten and five more.");
  await press(page, "Save");
  await expect(page.getByText(/^AI is working out the answer/)).toBeInViewport();
  await expect(
    page.getByText(/You can go back meanwhile\. If it's right, we save it\./),
  ).toBeVisible();
  await expectNothingCutOff(page);
  await page.goBack();
  const first = list(page).getByRole("listitem").first();
  await expect(first.getByRole("status")).toContainText("If it's right, we save it.");
  await expectNothingCutOff(page);
  goOn();
  await expect(first.getByRole("status")).toHaveText("Saved.");
  await expect(first).toContainText("Ten and five more.");
});

test("a wrong change that was left behind says so, and nothing is saved", async ({ page }) => {
  const { games } = await newFamily(page);
  const sprint = gameCalled(games, "Meadow sprint");
  const before = await savedNow(page, sprint);
  await openFirst(page, sprint);
  let goOn = () => {};
  const wait = new Promise<void>((resolve) => (goOn = resolve));
  await page.route(CHANGE, async (route) => {
    await wait;
    await route.continue();
  });
  await page.getByRole("radio", { name: "Right answer: 16" }).check();
  await press(page, "Save");
  await page.goBack();
  goOn();
  const first = list(page).getByRole("listitem").first();
  await expect(first.getByRole("status")).toHaveText("We couldn't save your change.");
  await first.getByRole("link", { name: "See why" }).click();
  await expect(alert(page)).toContainText("That answer isn't right.");
  await expect(page.getByRole("radio", { name: "Right answer: 16" })).toBeChecked();
  expect(await savedNow(page, sprint)).toBe(before);
});

test("what isn't saved waits on the game's page, also after a reload", async ({ page }) => {
  const { games } = await newFamily(page);
  const sprint = gameCalled(games, "Meadow sprint");
  await openFirst(page, sprint);
  await typeIn(box(page, "Answer 3"), "17");
  await page.goBack();
  const first = list(page).getByRole("listitem").first();
  await expect(first.getByRole("status")).toContainText("It isn't saved yet.");
  await expectNothingCutOff(page);
  await page.reload();
  await first.getByRole("link", { name: "Go on changing it" }).click();
  await expect(box(page, "Answer 3")).toHaveValue("17");
  await press(page, "Put it back as it was");
  await expect(box(page, "Answer 3")).toHaveValue("16");
  await press(page, "Back to the game");
  await expect(first.getByRole("link", { name: "Change it" })).toBeVisible();
  await expect(first.getByRole("status")).toHaveCount(0);
});

test("a child who's playing finishes with the old question, and then gets the new one", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000); // Every question, at the pace of a child
  const family = await newFamily(page);
  const nests = gameCalled(family.games, "Rounding nests");
  await share(page, nests, [family.aina]);
  const tablet = await browser.newContext({ reducedMotion: "reduce" });
  const child = await otherDevice(tablet, family);
  await press(child, "Children's area");
  await enterAs(child, AINA);
  await child.getByRole("button", { name: /Rounding nests/ }).click();
  await expect(child.getByRole("button", { name: "Play", exact: true })).toBeVisible();

  await openFirst(page, nests);
  await typeIn(box(page, "On the egg"), "33");
  await press(page, "Save");
  await expect(line(page, "33").getByRole("status")).toHaveText("Saved.");

  await playThrough(child, nests); // It throws if there's a question that isn't in the old game.
  await expect(child.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
  await child.reload();
  const { content } = nests;
  if (content.type !== "sort") throw new Error("Not a sorting game");
  const items = content.items.map((it) => (it.id === "i1" ? { ...it, text: "33" } : it));
  await expect(child.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await playThrough(child, { ...nests, content: { ...content, items } });
  await tablet.close();
});

const LONG =
  "Start at the biggest number, then count on in tens until you're nearly there, and after that count on in ones. Say each number out loud, so you never lose your way.";

for (const { game, change } of CASES)
  test(`${game}: nothing is cut off, with the longest reason and text at 200%`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const { games } = await newFamily(page);
    await openFirst(page, gameCalled(games, game));
    await change(page);
    await typeIn(box(page, "Why is it right?"), LONG);
    for (const percent of [100, 200]) {
      await setTextSize(page, percent);
      await expectNothingCutOff(page, [320, 390, 768, 1024, 1440]);
    }
    await page.goBack();
    await expect(list(page).getByRole("status")).toHaveCount(1);
    await expectNothingCutOff(page, [320, 390, 768, 1024, 1440]);
  });

for (const { game } of CASES)
  test(`${game}: the words at the top stay in the sky, also on a very wide screen`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const { games } = await newFamily(page);
    await openFirst(page, gameCalled(games, game));
    await expectDarkWordsInTheSky(page, [...SCREENS, [1920, 1080], [2560, 1267]]);
  });
