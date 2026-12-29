import { useEffect, useLayoutEffect, useRef } from "react";
import { LOOKS } from "../../ui/Button";
import { goAcross, goTo, Link } from "../../ui/route";
import { changeAt, gameAt } from "../changing/address";
import { useChanges, type Change, type Gone } from "../changing/Changes";
import { DeleteQuestion } from "../changing/DeleteQuestion";
import { isSame } from "../changing/question";
import type { OpenGame } from "./games";
import { QuestionPaper, QuestionPapers } from "./QuestionPaper";
import { questionsIn, type Read } from "./questions";

type LookThroughProps = {
  game: OpenGame;
  /** They've just been changing this one, so go on from there. */ at?: string | undefined;
  /** The game without a question they've deleted */ onNewest: (game: OpenGame) => void;
};

/**
 * For a parent who wants to know what's in a game without playing it, or to change it or delete a
 * question (SHARE-1, SHARE-4). Each question is a piece of paper of its own, so it's clear what
 * belongs to it.
 */
export function LookThrough({ game, at, onNewest }: LookThroughProps) {
  const gone = useChanges().goneFrom(game.id);
  const here = gone ? gone.at : at;
  return (
    <QuestionPapers>
      {questionsIn(game.content).map((question) => (
        <OneQuestion
          key={question.id}
          game={game}
          question={question}
          arriving={question.id === here}
          gone={question.id === here ? gone : null}
          onNewest={onNewest}
        />
      ))}
    </QuestionPapers>
  );
}

type OneQuestionProps = {
  game: OpenGame;
  question: Read;
  arriving: boolean;
  /** The question that was here until a moment ago */ gone: Gone | null;
  onNewest: (game: OpenGame) => void;
};

function OneQuestion({ game, question, arriving, gone, onNewest }: OneQuestionProps) {
  const { id, ask } = question;
  const news = [goneNews(gone), newsOf(useChanges().find(game.id, id))].filter((it) => it !== null);
  const link = news.find((it) => it.link)?.link ?? "Change it";
  const words = useRef<HTMLSpanElement>(null);
  const wasThere = useRef(false);
  useLayoutEffect(() => {
    if (!arriving) return;
    words.current?.focus({ preventScroll: true });
    // After deleting one from this list, the next one is already where they're looking.
    const block = wasThere.current ? "nearest" : "center";
    words.current?.closest("li")?.scrollIntoView({ block });
  }, [arriving, gone]);
  useEffect(() => {
    wasThere.current = true;
  }, []);
  return (
    <QuestionPaper
      question={question}
      words={words}
      about={news.map(({ key }) => `${key}-${id}`).join(" ")}
    >
      {/* At the bottom, so they're in one line with those of the questions beside it. */}
      <div className="mt-auto grid justify-items-start gap-3 pt-4">
        {news.map(({ key, says, isGood }) => (
          <span
            key={key}
            role="status"
            id={`${key}-${id}`}
            className={`cut block animate-note px-[min(1rem,3.5vw)] py-2 font-bold text-ink ${isGood ? "bg-mint" : "bg-sun"}`}
          >
            {says}
          </span>
        ))}
        <DeleteQuestion
          game={game}
          itemId={id}
          look="quiet"
          onDeleted={onNewest}
          beside={
            <Link
              to={changeAt(game.id, id)}
              go={(to) => {
                // Back then leads to this question, also from the page where a new game was made.
                goAcross(gameAt(game.id, id));
                goTo(to);
              }}
              className={LOOKS.quiet}
              aria-label={`${link}: ${ask}`}
            >
              {link}
            </Link>
          }
          label={`Delete: ${ask}`}
        >
          Delete
        </DeleteQuestion>
      </div>
    </QuestionPaper>
  );
}

type News = { key: string; says: string; link?: string; isGood?: boolean };

const goneNews = (gone: Gone | null): News | null =>
  gone && { key: "gone", says: `Deleted. ${String(gone.left)} questions left.`, isGood: true };

function newsOf(change: Change | undefined): News | null {
  const key = "news";
  if (!change) return null;
  if (change.state === "saved") return { key, says: "Saved.", isGood: true };
  if (change.state === "checking")
    return { key, says: "We're checking your change. If it's right, we save it.", link: "See it" };
  if (change.problem) return { key, says: "We couldn't save your change.", link: "See why" };
  if (isSame(change.was, change.now)) return null;
  return {
    key,
    says: "You started changing this. It isn't saved yet.",
    link: "Go on changing it",
  };
}
