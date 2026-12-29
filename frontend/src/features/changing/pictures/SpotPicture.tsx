import { C } from "../../../ui/art/paint";
import { CRACKS } from "../../games/boards/spot/shapes";
import { longestOf, Rock, SANDS } from "../../games/boards/spot/Stone";
import { RightOne } from "../RightOne";
import { WordsBox } from "../WordsBox";
import { AskPaper } from "./AskPaper";
import { withText, type PictureProps } from "./picture";

/** All lines in one size, as in the game */
const lookOf = (longest: number) =>
  longest <= 18 ? "font-display text-[min(1.375rem,9vw)]" : "text-[1.0625rem] font-bold";

/** The wall of stones. The one with the mistake has cracks, and below is what was behind it. */
export function SpotPicture({ question, problems, held, onChange }: PictureProps<"spot">) {
  const { ask, lines, wrong, fix } = question.item;
  const look = lookOf(longestOf([...lines, fix]));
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
      <div className="mx-auto mt-6 grid w-[min(100%-32px,760px)] gap-3.5">
        <ul aria-label="Lines" className="grid gap-3.5">
          {lines.map((line, i) => (
            <li key={i} className="relative">
              <Rock stone={i} fill={SANDS[i % SANDS.length] ?? C.sun} edge={C.rose} />
              {i === wrong && <Cracks />}
              <span className="relative flex flex-wrap items-center justify-center gap-x-3 gap-y-2 px-3.5 py-3 text-ink sm:px-6">
                <span className="min-w-0 flex-[1_1_12rem]">
                  <WordsBox
                    label={`Line ${String(i + 1)}`}
                    name={`lines.${String(i)}`}
                    value={line}
                    problems={problems}
                    held={held}
                    className={look}
                    onChange={(words) => {
                      onChange({ lines: withText(lines, i, words) });
                    }}
                  />
                </span>
                <RightOne
                  name="wrong"
                  says="The mistake"
                  of={line}
                  picked={i === wrong}
                  held={held}
                  onPick={() => {
                    onChange({ wrong: i });
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
        <div className="on-dark relative mt-1">
          <Rock stone={2} fill={C.plum} edge={C.plumDeep} />
          <div className="relative px-3.5 pt-3 pb-4 text-shell sm:px-6">
            <WordsBox
              label="It should say"
              hasLabel
              name="fix"
              value={fix}
              problems={problems}
              held={held}
              className={look}
              onChange={(words) => {
                onChange({ fix: words });
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
}

const Cracks = () => (
  <svg
    viewBox="0 0 100 100"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="absolute inset-0 size-full"
  >
    <path
      d={CRACKS}
      fill="none"
      stroke={C.plum}
      strokeOpacity=".24"
      strokeWidth="3"
      vectorEffect="non-scaling-stroke"
      strokeLinejoin="round"
    />
  </svg>
);
