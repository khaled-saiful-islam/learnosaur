import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { vi } from "vitest";
import type { Syllabus } from "../features/syllabus/syllabus";

export const topicsIn = ({ areas }: Syllabus) => areas.flatMap(({ topics }) => topics);

/** Every topic, beside the open one or, on a phone, around it */
export const topicList = () => screen.findByLabelText("Topics");
/** Its name comes first, and then how it's going. */
export const topicButton = async (name: string) =>
  within(await topicList()).getByRole("button", { name: (words) => words.startsWith(name) });
export const openTopic = () => screen.findByRole("region");

/** The line of one goal, after a tap on its topic if that isn't open yet. */
export async function goalIn(list: Syllabus, code: string, user: UserEvent) {
  const topic = topicsIn(list).find(({ objectives }) => objectives.some((it) => it.code === code));
  const button = await topicButton(topic?.name ?? "");
  const isOpen = button.ariaCurrent === "true" || button.ariaExpanded === "true";
  if (!isOpen) await user.click(button);
  const line = (await screen.findByText(code)).closest("li");
  if (!line) throw new Error(`${code} isn't in a list`);
  return line;
}

/** A screen with room for the topics and the open one side by side, or without */
export function screenIs(size: "wide" | "narrow", { still = false } = {}) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("width") ? size === "wide" : still,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
