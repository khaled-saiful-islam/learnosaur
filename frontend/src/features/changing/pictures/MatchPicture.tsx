import { EggHalf } from "../../../ui/art/EggHalf";
import { WordsBox } from "../WordsBox";
import type { PictureProps } from "./picture";

const SHAPE = { crown: 52, teeth: 20, dome: 150 };
const HALVES = [
  { side: "top", name: "left", label: "Top half" },
  { side: "bottom", name: "right", label: "Bottom half" },
] as const;

/** One egg in two halves: what belongs together fits together. */
export const MatchPicture = ({
  question,
  egg,
  problems,
  held,
  onChange,
}: PictureProps<"match">) => (
  <div className="half-lit mx-auto grid w-[min(100%-32px,max(340px,20rem))]">
    {HALVES.map(({ side, name, label }) => (
      <div
        key={side}
        className={`grid ${side === "top" ? "min-h-[190px]" : "-mt-[7px] min-h-[190px]"}`}
      >
        <EggHalf subject={egg.subject} side={side} shape={SHAPE}>
          <span className={`block w-[min(270px,74vw)] ${side === "top" ? "pt-3" : "pb-3"}`}>
            <WordsBox
              label={label}
              hasLabel
              name={name}
              value={question.item[name]}
              problems={problems}
              held={held}
              className="font-display text-[min(1.625rem,10vw)]"
              onChange={(words) => {
                onChange({ [name]: words });
              }}
            />
          </span>
        </EggHalf>
      </div>
    ))}
  </div>
);
