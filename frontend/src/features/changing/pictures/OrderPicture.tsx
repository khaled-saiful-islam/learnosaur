import { Fragment, useState } from "react";
import { Plate } from "../../../ui/art/Plate";
import { WordsBox } from "../WordsBox";
import { AskPaper } from "./AskPaper";
import { withText, type PictureProps } from "./picture";

/**
 * The plates of a stegosaurus in the right order, each with its number and its words. They stand in
 * a row if there's room, and below each other if there isn't.
 */
export function OrderPicture({ question, problems, held, onChange }: PictureProps<"order">) {
  const { ask, cards } = question.item;
  /** The two that swapped last. `count` is new each time, so it's shown each time. */
  const [swapped, setSwapped] = useState({ at: -9, count: 0 });
  function swap(at: number) {
    if (held) return;
    const from = (i: number) => (i === at ? at + 1 : i === at + 1 ? at : i);
    onChange({ cards: cards.map((text, i) => cards[from(i)] ?? text) });
    setSwapped(({ count }) => ({ at, count: count + 1 }));
  }
  return (
    <>
      <AskPaper
        ask={ask}
        problems={problems}
        held={held}
        onChange={(words) => {
          onChange({ ask: words });
        }}
      />
      <div className="@container mx-auto mt-7 w-full max-w-[1120px] px-4">
        <ol
          aria-label="Plates, from first to last"
          className="mx-auto flex max-w-[560px] flex-col gap-1.5 @[50rem]:max-w-none @[50rem]:flex-row @[50rem]:items-end @[50rem]:gap-2"
        >
          {cards.map((text, i) => {
            const hasMoved = i === swapped.at || i === swapped.at + 1;
            return (
              <Fragment key={i}>
                <li className="min-w-0 @[50rem]:flex-1 @[50rem]:basis-0">
                  <span
                    key={hasMoved ? swapped.count : 0}
                    className={`flex items-center gap-2 @[50rem]:flex-col @[50rem]:gap-0 ${hasMoved ? "animate-pop" : ""}`}
                  >
                    <span className="block h-[64px] w-[54px] flex-none @[50rem]:-mb-3 @[50rem]:h-[124px] @[50rem]:w-[104px]">
                      <Plate coat={i}>
                        <span
                          aria-hidden="true"
                          className="font-display text-[24px] leading-none @[50rem]:text-[40px]"
                        >
                          {i + 1}
                        </span>
                      </Plate>
                    </span>
                    <span className="cut relative block w-full min-w-0 bg-shell p-1.5 text-ink">
                      <WordsBox
                        label={`Plate ${String(i + 1)}`}
                        name={`cards.${String(i)}`}
                        value={text}
                        problems={problems}
                        held={held}
                        className={
                          text.length <= 18
                            ? "font-display text-[min(1.375rem,9vw)]"
                            : "text-[1.0625rem] font-bold"
                        }
                        onChange={(words) => {
                          onChange({ cards: withText(cards, i, words) });
                        }}
                      />
                    </span>
                  </span>
                </li>
                {i < cards.length - 1 && (
                  <li className="ml-[62px] flex-none self-center @[50rem]:ml-0 @[50rem]:self-end">
                    <button
                      type="button"
                      aria-disabled={held}
                      aria-label={`Swap ${text} and ${cards[i + 1] ?? ""}`}
                      onClick={() => {
                        swap(i);
                      }}
                      className="cut flex min-h-12 min-w-12 items-center gap-2 bg-sky px-3 py-1.5 leading-tight text-ink hover:bg-pink focus-visible:-outline-offset-4 aria-disabled:opacity-60 @[50rem]:flex-col @[50rem]:gap-0.5 @[50rem]:px-2"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className="w-[22px] rotate-90 @[50rem]:rotate-0"
                      >
                        <path
                          d="M4 8H19M15 4L19 8L15 12M20 16H5M9 12L5 16L9 20"
                          fill="none"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="stroke-ink"
                        />
                      </svg>
                      Swap
                    </button>
                  </li>
                )}
              </Fragment>
            );
          })}
        </ol>
      </div>
    </>
  );
}
