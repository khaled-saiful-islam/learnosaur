import type { EggLook } from "../../../ui/art/GameEgg";
import type { GameType } from "../../games/content";
import type { Question } from "../question";

type QuestionOf<T extends GameType> = Extract<Question, { type: T }>;

/** The question as a child sees it, with everything on it to change. */
export type PictureProps<T extends GameType> = {
  question: QuestionOf<T>;
  /** The game's own egg */ egg: EggLook;
  /** By the name of the box */ problems: Record<string, string>;
  /** It's being checked, so nothing can change. */ held: boolean;
  onChange: (part: Partial<QuestionOf<T>["item"]>) => void;
};

/** The same list with one text changed */
export const withText = (texts: readonly string[], at: number, text: string) =>
  texts.map((old, i) => (i === at ? text : old));
