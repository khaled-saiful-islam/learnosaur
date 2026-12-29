import type { ReactNode, Ref } from "react";
import type { Read } from "./questions";

/** Every question of a game, as many side by side as there's room for. In rem, so large text counts. */
export const QuestionPapers = ({ children }: { children: ReactNode }) => (
  <div className="@container mt-4">
    <ol
      aria-label="Questions and answers"
      className="grid gap-4 [counter-reset:question] *:wrap-anywhere @[42rem]:grid-cols-2 @[64rem]:grid-cols-3"
    >
      {children}
    </ol>
  </div>
);

type QuestionPaperProps = {
  question: Read;
  /** For whoever is sent to this question */ words?: Ref<HTMLSpanElement>;
  /** What else belongs to it, by its IDs */ about?: string;
  /** What a parent can do with it */ children?: ReactNode;
};

/** One question with its answer, on a piece of paper of its own */
export const QuestionPaper = ({ question, words, about, children }: QuestionPaperProps) => {
  const { ask, choices, answer, why } = question;
  return (
    // With large text on a phone, the words need the width more than the edges do.
    <li className="cut flex scroll-my-4 flex-col bg-ink px-[min(1.25rem,5vw)] pt-4 pb-5 [counter-increment:question]">
      <span className="font-display text-[1.375rem] leading-tight">
        <span aria-hidden="true" className="mr-3 text-yolk before:content-[counter(question)]" />
        {/* Without a place to break here, "10" and "Smallest" would be one long word. */}
        <wbr />
        <span
          ref={words}
          tabIndex={words ? -1 : undefined}
          aria-describedby={about || undefined}
          className="outline-none"
        >
          {ask}
        </span>
      </span>
      {choices && <span className="mt-1.5 block">{choices}</span>}
      <span className="mt-1.5 block font-bold text-yolk">Answer: {answer}</span>
      <span className="mt-0.5 block">{why}</span>
      {children}
    </li>
  );
};
