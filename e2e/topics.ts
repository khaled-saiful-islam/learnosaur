import { expect, type Page } from "@playwright/test";
import { pause } from "./family";

/** The pages with topics: what a child learns, and picking what a game practises. */

export type Goal = { code: string; words: string; practice: "game" | "together" };
export type Topic = { name: string; objectives: Goal[] };
type List = { edition: string; notice: string; areas: { name: string; topics: Topic[] }[] };

/** What the real server gives this parent. The list itself may change at any time. */
export async function listOf(page: Page, year = 3, subject = "maths") {
  const reply = await page.request.get(`/api/syllabus/${subject}?year=${String(year)}`);
  expect(reply.status(), `is the ${subject} list loaded? Year ${String(year)}`).toBe(200);
  const list = (await reply.json()) as List;
  const topics = list.areas.flatMap((area) => area.topics);
  const [longest] = topics.toSorted((a, b) => b.objectives.length - a.objectives.length);
  if (!longest) throw new Error("There are no topics");
  return { ...list, topics, longest, goals: topics.flatMap(({ objectives }) => objectives) };
}

/** Every topic: beside the open one or, on a small screen, around it. */
export const topicList = (page: Page) => page.getByLabel("Topics", { exact: true });
export const topicButton = (page: Page, name: string) =>
  topicList(page)
    .getByRole("button")
    .filter({ has: page.getByText(name, { exact: true }) });
/** The first row, where a game can be made: what's hardest so far, and what's new to try. */
export const NEXT = "Practise next";
/** The goals of the open one. There's never more than one. */
export const openTopic = (page: Page) => page.getByRole("region");

/** Tap a topic, unless it's the one that's open. Without a name: the first one. */
export async function show(page: Page, name?: string) {
  const button = name ? topicButton(page, name) : topicList(page).getByRole("button").first();
  await expect(button).toBeVisible();
  const isOpen = await button.evaluate(
    (it) => it.ariaCurrent === "true" || it.ariaExpanded === "true",
  );
  // A tap so soon after the last one is taken for a double tap, so also before this one.
  await pause(page);
  if (!isOpen) await button.click();
  await pause(page);
  const topic = name ? page.getByRole("region", { name, exact: true }) : openTopic(page);
  await expect(topic).toBeVisible();
  await expect(openTopic(page)).toHaveCount(1);
  return topic;
}

/** The line of one goal, wherever it is in the list. */
export async function showGoal(page: Page, code: string) {
  const { topics } = await listOf(page);
  const topic = topics.find(({ objectives }) => objectives.some((goal) => goal.code === code));
  if (!topic) throw new Error(`There's no ${code}`);
  return (await show(page, topic.name)).getByRole("listitem").filter({ hasText: code });
}
