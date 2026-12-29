import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "../../../ui/Button";

/** What has just happened on this shelf, or why it didn't */
export type News = {
  /** The same for as long as it's the same piece of news */ about: object;
  message: ReactNode;
  problem: string | null;
  /** The way back, in words */ undo: string | null;
};

type ShelfNoteProps = {
  /** How the shelf works. It's here when there's no news. */ hint: ReactNode;
  news: News | null;
  onUndo: () => void;
  /** They've had time to read it. */ onRead: () => void;
};

/** Long enough to read it and to change one's mind. The button under the egg can do it later too. */
const STAYS_MS = 12_000;

/**
 * One line beside the shelf's name. On a wide screen the news takes the place of the hint. On a small
 * one it lies at the bottom, where the nests just were, because the name may be off the screen. So
 * nothing on the page moves for it. Only news of several lines, in large text, makes its row higher.
 */
export function ShelfNote({ hint, news, onUndo, onRead }: ShelfNoteProps) {
  const paper = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!news) return;
    // The button they pressed may have gone with its egg. Then the keyboard goes on from here.
    if (news.message && document.activeElement === document.body)
      words.current?.focus({ preventScroll: true });
    const later = setInterval(() => {
      const isPointedAt = paper.current?.matches(":hover");
      if (!isPointedAt && !paper.current?.querySelector(":focus-visible")) onRead();
    }, STAYS_MS);
    return () => {
      clearInterval(later);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each piece of news
  }, [news?.about]);
  return (
    <div className="flex min-h-12 items-center max-lg:mt-1 lg:grid lg:*:[grid-area:1/1]">
      <p className={news ? "lg:invisible" : ""}>{hint}</p>
      <div
        ref={paper}
        data-held
        className={
          news
            ? `cut flex w-fit max-w-full flex-wrap items-center gap-x-4 gap-y-2 py-1.5 pr-1.5 pl-[min(1.25rem,5vw)] text-ink max-lg:cast max-lg:fixed max-lg:inset-x-3 max-lg:bottom-3 max-lg:z-30 max-lg:mx-auto lg:-my-1.5 animate-note ${news.problem ? "bg-pink" : "bg-mint"}`
            : ""
        }
      >
        <p
          role="status"
          ref={words}
          tabIndex={-1}
          className="leading-snug font-bold outline-none wrap-anywhere not-empty:py-1.5 not-empty:pr-3"
        >
          {news?.message}
        </p>
        {news?.problem && (
          <p role="alert" className="py-1.5 pr-3 font-bold">
            {news.problem}
          </p>
        )}
        {news?.undo && (
          <Button className="px-[min(1.25rem,4vw)]!" onClick={onUndo}>
            {news.undo}
          </Button>
        )}
      </div>
    </div>
  );
}
