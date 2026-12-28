import { Button } from "../../ui/Button";
import { goBack, goTo } from "../../ui/route";
import { nestsWith } from "./nestsWith";

type BackToNestsProps = {
  /** Whose nest to open if they came from outside the app */ to?: string;
  /** They came from another page than the nests, such as a game's. */ isFar?: boolean;
};

/** The parent's home as they left it. */
export const BackToNests = ({ to, isFar = false }: BackToNestsProps) => (
  <Button
    onClick={() => {
      if (isFar) goTo(nestsWith(to));
      else goBack(nestsWith(to));
    }}
  >
    Back to nests
  </Button>
);
