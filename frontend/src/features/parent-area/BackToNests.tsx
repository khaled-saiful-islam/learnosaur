import { Button } from "../../ui/Button";
import { cameFrom, goBack, goTo } from "../../ui/route";
import { BANK } from "../bank/address";
import { nestsWith } from "./nestsWith";

type BackToNestsProps = {
  /** Whose nest to open if they came from outside the app */ to?: string;
  /** They came from another page than the nests, such as a game's. */ isFar?: boolean;
};

/** The parent's home as they left it. From a game they took in the Games bank, it's back to there. */
export const BackToNests = ({ to, isFar = false }: BackToNestsProps) => (
  <Button
    onClick={() => {
      if (isFar) goTo(nestsWith(to));
      else goBack(nestsWith(to));
    }}
  >
    {!isFar && cameFrom()?.startsWith(BANK) ? "Back to the Games bank" : "Back to nests"}
  </Button>
);
