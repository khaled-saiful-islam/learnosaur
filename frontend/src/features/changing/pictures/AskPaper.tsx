import { Paper } from "../../games/Paper";
import { WordsBox } from "../WordsBox";

type AskPaperProps = {
  ask: string;
  problems: Record<string, string>;
  held: boolean;
  onChange: (ask: string) => void;
};

/** The paper at the top of every game, with the question on it */
export const AskPaper = ({ ask, ...rest }: AskPaperProps) => (
  <Paper>
    <WordsBox
      label="The question"
      hasLabel
      name="ask"
      value={ask}
      className="font-display text-[min(1.5rem,9vw)]"
      {...rest}
    />
  </Paper>
);
