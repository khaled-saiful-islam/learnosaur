import { MatchPicture } from "./pictures/MatchPicture";
import { OrderPicture } from "./pictures/OrderPicture";
import type { PictureProps } from "./pictures/picture";
import { QuickPicture } from "./pictures/QuickPicture";
import { SortPicture } from "./pictures/SortPicture";
import { SpotPicture } from "./pictures/SpotPicture";
import type { Question } from "./question";

type AnyPictureProps = Omit<PictureProps<"quick">, "question" | "onChange"> & {
  question: Question;
  onChange: (part: Partial<Question["item"]>) => void;
};

/** Each type of game has its own. */
export function Picture({ question, ...rest }: AnyPictureProps) {
  switch (question.type) {
    case "quick":
      return <QuickPicture question={question} {...rest} />;
    case "match":
      return <MatchPicture question={question} {...rest} />;
    case "sort":
      return <SortPicture question={question} {...rest} />;
    case "order":
      return <OrderPicture question={question} {...rest} />;
    case "spot":
      return <SpotPicture question={question} {...rest} />;
  }
}
