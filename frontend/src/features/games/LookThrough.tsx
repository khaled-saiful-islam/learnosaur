import { useLayoutEffect, useRef } from "react";
import { goAcross, goTo, Link } from "../../ui/route";
import { changeAt, gameAt } from "../changing/address";
import { useChanges, type Change } from "../changing/Changes";
import { isSame } from "../changing/question";
import type { OpenGame } from "./games";
import { questionsIn, type Read } from "./questions";

type LookThroughProps = {
  game: OpenGame;
  /** They've just been changing this one, so go on from there. */ at?: string | undefined;
};

/** For a parent who wants to know what's in a game without playing it, or to change it (SHARE-1, SHARE-4). */
export const LookThrough = ({ game, at }: LookThroughProps) => (
  // Two of them side by side if there's room. In rem, so large text counts too.
  <div className="@container mt-4">
    <ol
      aria-label="Questions and answers"
      className="grid gap-x-12 @[42rem]:grid-cols-2 *:wrap-anywhere"
    >
      {questionsIn(game.content).map((question) => (
        <OneQuestion
          key={question.id}
          gameId={game.id}
          question={question}
          arriving={question.id === at}
        />
      ))}
    </ol>
  </div>
);

type OneQuestionProps = { gameId: string; question: Read; arriving: boolean };

function OneQuestion({ gameId, question, arriving }: OneQuestionProps) {
  const { id, ask, choices, answer, why } = question;
  const news = newsOf(useChanges().find(gameId, id));
  const words = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!arriving) return;
    words.current?.focus({ preventScroll: true });
    words.current?.scrollIntoView({ block: "center" });
  }, [arriving]);
  return (
    <li className="border-t-2 border-shell/20 py-4">
      <span className="flex flex-wrap items-start justify-between gap-x-4">
        <span
          ref={words}
          tabIndex={-1}
          aria-describedby={news ? `news ${id}` : undefined}
          className="flex-[1_1_12rem] pt-2.5 font-display text-[1.375rem] leading-tight outline-none"
        >
          {ask}
        </span>
        <Link
          to={changeAt(gameId, id)}
          go={(to) => {
            // Back then leads to this question, also from the page where a new game was made.
            goAcross(gameAt(gameId, id));
            goTo(to);
          }}
          className="inline-flex min-h-12 items-center font-bold underline decoration-2 underline-offset-4 hover:text-yolk"
        >
          {news?.link ?? "Change it"}
          <span className="sr-only">: {ask}</span>
        </Link>
      </span>
      {choices && <span className="block">{choices}</span>}
      <span className="mt-1 block font-bold text-yolk">Answer: {answer}</span>
      <span className="block">{why}</span>
      {news && (
        <span
          role="status"
          id={`news ${id}`}
          className={`cut mt-2.5 block w-fit animate-note px-4 py-2 font-bold text-ink ${news.isGood ? "bg-mint" : "bg-sun"}`}
        >
          {news.says}
        </span>
      )}
    </li>
  );
}

type News = { says: string; link?: string; isGood?: boolean };

function newsOf(change: Change | undefined): News | null {
  if (!change) return null;
  if (change.state === "saved") return { says: "Saved.", isGood: true };
  if (change.state === "checking")
    return { says: "We're checking your change. If it's right, we save it.", link: "See it" };
  if (change.problem) return { says: "We couldn't save your change.", link: "See why" };
  if (isSame(change.was, change.now)) return null;
  return { says: "You started changing this. It isn't saved yet.", link: "Go on changing it" };
}
