import { useId, type CSSProperties } from "react";
import { EMPTY } from "./question";

type WordsBoxProps = {
  /** What it's called. Shown only if there's room for it: then `hasLabel`. */ label: string;
  hasLabel?: boolean;
  /** As in `problemsIn` */ name: string;
  value: string;
  problems: Record<string, string>;
  /** It's being checked, so nothing can change. */ held: boolean;
  onChange: (words: string) => void;
  className?: string;
  style?: CSSProperties;
};

/** A line break would only be a space in the game. */
const inOneLine = (words: string) => words.replaceAll(/\s*[\r\n]+\s*/g, " ");

/**
 * Words on a drawing that can be changed right there. The box is as high as its words need: behind
 * it lies a copy of them that nobody sees or hears, because not every browser can do that itself.
 */
export function WordsBox(props: WordsBoxProps) {
  const {
    label,
    hasLabel = false,
    name,
    value,
    problems,
    held,
    onChange,
    className,
    style,
  } = props;
  const id = useId();
  const problem = problems[name];
  return (
    <span className="grid w-full min-w-0">
      <label
        htmlFor={id}
        className={hasLabel ? "mb-1 block text-center text-base leading-tight" : "sr-only"}
      >
        {label}
      </label>
      <span
        data-words={`${value} `}
        style={style}
        className={`grid text-center leading-tight *:col-start-1 *:row-start-1 after:invisible after:col-start-1 after:row-start-1 after:border-2 after:px-2 after:py-2 after:wrap-anywhere after:whitespace-pre-wrap after:content-[attr(data-words)] ${className ?? ""}`}
      >
        <textarea
          id={id}
          name={name}
          rows={1}
          value={value}
          readOnly={held}
          aria-invalid={Boolean(problem)}
          aria-describedby={problem ? `${id}problem` : undefined}
          onKeyDown={(key) => {
            if (key.key === "Enter" && !key.nativeEvent.isComposing) key.preventDefault();
          }}
          onChange={({ target }) => {
            onChange(inOneLine(target.value));
          }}
          className="block size-full min-h-12 resize-none overflow-hidden rounded-[10px_13px_9px_12px] border-2 border-dashed border-current/50 bg-transparent px-2 py-2 text-center wrap-anywhere read-only:border-transparent hover:border-current focus:border-solid focus:border-current aria-invalid:border-solid aria-invalid:border-verm aria-invalid:outline-4 aria-invalid:-outline-offset-4 aria-invalid:outline-verm"
        />
      </span>
      {problem && (
        <span id={`${id}problem`} className="mt-1 block text-base leading-tight font-bold">
          {problem}
        </span>
      )}
    </span>
  );
}

/** Nobody has to hear that a box is empty while they're still writing in it. */
export const withoutEmpty = (problems: Record<string, string>) =>
  Object.fromEntries(Object.entries(problems).filter(([, problem]) => problem !== EMPTY));
