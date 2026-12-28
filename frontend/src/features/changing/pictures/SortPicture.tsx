import { EggHalf } from "../../../ui/art/EggHalf";
import { GameEgg } from "../../../ui/art/GameEgg";
import { Nest } from "../../../ui/art/Nest";
import { Mark } from "../RightOne";
import { WordsBox } from "../WordsBox";
import type { PictureProps } from "./picture";

/** Two halves without a crack are a whole egg, and it's as large as its words need. */
const TOP = { crown: 46, teeth: 0, dome: 130 };
const BOTTOM = { crown: 38, teeth: 0, dome: 96 };

/** One egg with words on it, and the nests. The small egg lies where it belongs. */
export function SortPicture({ question, egg, problems, held, onChange }: PictureProps<"sort">) {
  const { groups, item } = question;
  return (
    <>
      <div className="mx-auto grid w-[min(100%-32px,max(280px,17rem))]">
        <EggHalf subject={egg.subject} side="top" shape={TOP}>
          <span className="block w-[min(230px,64vw)] pt-5 pb-2">
            <WordsBox
              label="On the egg"
              hasLabel
              name="text"
              value={item.text}
              problems={problems}
              held={held}
              className="font-display text-[min(1.625rem,10vw)]"
              onChange={(text) => {
                onChange({ text });
              }}
            />
          </span>
        </EggHalf>
        <div className="-mt-px grid min-h-[78px]">
          <EggHalf subject={egg.subject} side="bottom" shape={BOTTOM}>
            {null}
          </EggHalf>
        </div>
      </div>
      <div
        role="radiogroup"
        aria-label="The nest it belongs in"
        className="mx-auto mt-2 flex w-full max-w-[1080px] flex-wrap items-end justify-center gap-x-3 gap-y-5 px-3"
      >
        {groups.map(({ id, label }) => {
          const picked = id === item.group;
          return (
            <label
              key={id}
              className="group relative grid max-w-[250px] flex-1 basis-[min(100%,8.5rem)] justify-items-center"
            >
              <span className="block w-full">
                <Nest wide>
                  <span className="relative block aspect-[10/4] w-full">
                    {picked && (
                      <span className="absolute bottom-[-12%] left-1/2 block w-[36%] -translate-x-1/2">
                        <span className="block animate-drop">
                          <GameEgg {...egg} />
                        </span>
                      </span>
                    )}
                  </span>
                </Nest>
              </span>
              <span className="cut mt-1.5 flex min-h-12 max-w-full items-center gap-2 bg-shell px-3 py-2 leading-tight text-ink group-hover:bg-pink group-has-checked:bg-yolk group-has-checked:font-bold group-has-focus-visible:outline-3 group-has-focus-visible:outline-offset-4 group-has-focus-visible:outline-yolk">
                <Mark picked={picked} />
                <span className="min-w-0 wrap-anywhere">{label}</span>
              </span>
              <input
                type="radio"
                name="group"
                checked={picked}
                aria-disabled={held}
                onChange={() => {
                  if (!held) onChange({ group: id });
                }}
                className="absolute inset-0 size-full cursor-pointer appearance-none outline-none"
              />
            </label>
          );
        })}
      </div>
    </>
  );
}
